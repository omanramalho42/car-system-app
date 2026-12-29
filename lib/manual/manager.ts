import { useSyncExternalStore } from "react"
import { msg } from "@/lib/i18n/translator"
import type { ManualRequest, ManualSource } from "./catalog"
import { extractPages } from "./pdf"
import { deleteManual, readManual, saveManual, type StoredManual } from "./storage"

export interface ManualVehicle extends ManualRequest {
  makeId: number
  modelId: number
}

export type ManualState =
  | { status: "checking" }
  /** Ha fonte oficial, mas ainda nao foi baixado. */
  | { status: "available" }
  | { status: "downloading"; ratio: number | null }
  | { status: "indexing"; ratio: number }
  | { status: "ready"; manual: StoredManual }
  /** Nenhuma fonte oficial conhecida para este modelo e ano. */
  | { status: "missing" }
  /** sourceUrl: PDF oficial para abrir direto quando o servidor nao consegue baixar. */
  | { status: "error"; message: string; sourceUrl?: string }

const CHECKING: ManualState = { status: "checking" }
const states = new Map<string, ManualState>()
const listeners = new Set<() => void>()
/** Trabalho em andamento por veiculo; cancelar impede que um resultado antigo seja gravado. */
const jobs = new Map<string, AbortController>()

export const manualKey = (v: Pick<ManualVehicle, "makeId" | "modelId" | "year">) =>
  `${v.makeId}-${v.modelId}-${v.year}`

function setState(key: string, state: ManualState) {
  states.set(key, state)
  listeners.forEach((l) => l())
}

function startJob(key: string) {
  jobs.get(key)?.abort()
  const job = new AbortController()
  jobs.set(key, job)
  return job
}

class ManualError extends Error {
  constructor(
    message: string,
    readonly sourceUrl?: string
  ) {
    super(message)
  }
}

/** Pergunta ao servico de manuais onde esta o PDF deste carro. */
async function fetchSources({ makeName, modelName, year }: ManualVehicle): Promise<ManualSource[]> {
  const params = new URLSearchParams({ make: makeName, model: modelName, year: String(year) })
  const res = await fetch(`/api/manuals?${params}`)
  if (!res.ok) throw new Error(`Servico de manuais respondeu ${res.status}`)
  return (await res.json()).sources
}

async function idleState(vehicle: ManualVehicle): Promise<ManualState> {
  try {
    return { status: (await fetchSources(vehicle)).length > 0 ? "available" : "missing" }
  } catch {
    return { status: "error", message: msg("Não foi possível procurar o manual. Verifique a conexão e tente de novo.") }
  }
}

async function isPdf(file: Blob) {
  // O cabecalho pode vir depois de alguns bytes de lixo.
  return (await file.slice(0, 1024).text()).includes("%PDF-")
}

async function indexAndSave(
  key: string,
  file: Blob,
  info: Omit<StoredManual, "key" | "size" | "savedAt" | "pages">,
  signal: AbortSignal
) {
  setState(key, { status: "indexing", ratio: 0 })
  let shown = 0
  let pages: string[]
  try {
    pages = await extractPages(file, (ratio) => {
      signal.throwIfAborted()
      if (ratio - shown < 0.02 && ratio < 1) return
      shown = ratio
      setState(key, { status: "indexing", ratio })
    })
  } catch (error) {
    signal.throwIfAborted()
    console.error("Falha ao ler o PDF do manual", error)
    throw new ManualError(msg("Não foi possível ler este PDF. Ele pode estar protegido por senha ou danificado."))
  }
  signal.throwIfAborted()
  const manual: StoredManual = { ...info, key, size: file.size, savedAt: new Date().toISOString(), pages }
  try {
    await saveManual(manual, file)
  } catch {
    throw new ManualError(msg("Não há espaço no navegador para guardar o manual."))
  }
  if (signal.aborted) {
    await deleteManual(key)
    return
  }
  setState(key, { status: "ready", manual })
}

async function downloadFile(url: string, signal: AbortSignal, onProgress: (ratio: number | null) => void) {
  const res = await fetch(url, { signal })
  if (res.status === 404) return "not-found"
  if (!res.ok || !res.body) return null
  const total = Number(res.headers.get("x-manual-size")) || null
  const chunks: BlobPart[] = []
  const reader = res.body.getReader()
  let received = 0
  let shown = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value as Uint8Array<ArrayBuffer>)
    received += value.length
    if (total && received / total - shown > 0.02) {
      shown = received / total
      onProgress(Math.min(shown, 1))
    }
  }
  if (total && received !== total) return null
  const file = new Blob(chunks, { type: "application/pdf" })
  return (await isPdf(file)) ? file : null
}

function fail(key: string, signal: AbortSignal, error: unknown) {
  if (signal.aborted) return
  setState(key, {
    status: "error",
    message:
      error instanceof ManualError ? error.message : msg("Não foi possível baixar o manual. Verifique a conexão e tente de novo."),
    sourceUrl: error instanceof ManualError ? error.sourceUrl : undefined,
  })
}

export const manualManager = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  getState(key: string) {
    return states.get(key) ?? CHECKING
  },

  /** Descobre se o manual ja esta guardado, sem baixar nada. */
  async check(vehicle: ManualVehicle) {
    const key = manualKey(vehicle)
    if (states.has(key)) return
    let next: ManualState | undefined
    try {
      const manual = await readManual(key)
      if (manual) next = { status: "ready", manual }
    } catch {
      // Sem IndexedDB (navegacao privada em alguns navegadores): segue como nao baixado.
    }
    next ??= await idleState(vehicle)
    if (!states.has(key)) setState(key, next)
  },

  /** Baixa o manual oficial se houver fonte e ele ainda nao estiver guardado. */
  async ensure(vehicle: ManualVehicle) {
    await manualManager.check(vehicle)
    if (manualManager.getState(manualKey(vehicle)).status === "available") await manualManager.download(vehicle)
  },

  async download(vehicle: ManualVehicle) {
    const key = manualKey(vehicle)
    const { signal } = startJob(key)
    setState(key, { status: "downloading", ratio: null })
    let publishedUrl: string | undefined
    try {
      for (const source of await fetchSources(vehicle)) {
        signal.throwIfAborted()
        const params = new URLSearchParams({
          make: vehicle.makeName,
          model: vehicle.modelName,
          year: String(vehicle.year),
          source: source.id,
        })
        const file = await downloadFile(`/api/manuals/file?${params}`, signal, (ratio) =>
          setState(key, { status: "downloading", ratio })
        )
        signal.throwIfAborted()
        if (file === "not-found") continue
        publishedUrl ??= source.url
        if (!file) continue
        const { title, language, note, url } = source
        await indexAndSave(key, file, { title, language, note, sourceUrl: url, origin: "official" }, signal)
        return
      }
      signal.throwIfAborted()
      if (!publishedUrl) {
        setState(key, { status: "missing" })
        return
      }
      throw new ManualError(
        msg("O site da montadora recusou o download automático. Abra o PDF oficial no navegador e envie o arquivo aqui."),
        publishedUrl
      )
    } catch (error) {
      fail(key, signal, error)
    }
  },

  async upload(vehicle: ManualVehicle, file: File) {
    const key = manualKey(vehicle)
    const previous = manualManager.getState(key)
    if (!(await isPdf(file))) throw new Error(msg("Escolha um arquivo PDF."))
    const { signal } = startJob(key)
    try {
      await indexAndSave(key, file, { title: file.name.replace(/\.pdf$/i, ""), origin: "upload" }, signal)
    } catch (error) {
      if (signal.aborted) return
      // O manual anterior continua guardado; um arquivo ruim nao deve esconde-lo.
      if (previous.status === "ready") {
        setState(key, previous)
        throw error
      }
      fail(key, signal, error)
    }
  },

  async remove(vehicle: ManualVehicle) {
    const key = manualKey(vehicle)
    jobs.get(key)?.abort()
    await deleteManual(key)
    states.delete(key)
    listeners.forEach((l) => l())
    await manualManager.check(vehicle)
  },
}

export function useManualState(key: string) {
  return useSyncExternalStore(
    manualManager.subscribe,
    () => manualManager.getState(key),
    () => CHECKING
  )
}
