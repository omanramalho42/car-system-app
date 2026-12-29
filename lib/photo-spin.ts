import { msg } from "@/lib/i18n/translator"

/** Fotos do giro 360, guardadas no IndexedDB porque não cabem no localStorage. */
const DATABASE = "autogest_photo_spin"
const STORE = "spins"
const MAX_SIDE = 1280
const VIDEO_FRAMES = 36
export const MIN_FRAMES = 4
export const MAX_FRAMES = 72

export type VehicleKey = { makeId: number; modelId: number; year: number }
const keyOf = (v: VehicleKey) => `${v.makeId}-${v.modelId}-${v.year}`

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const transaction = open.result.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => {
        open.result.close()
        resolve(request.result)
      }
      transaction.onerror = transaction.onabort = () => {
        open.result.close()
        reject(transaction.error)
      }
    }
  })
}

export const loadSpin = async (vehicle: VehicleKey) =>
  ((await run("readonly", (s) => s.get(keyOf(vehicle)))) as Blob[] | undefined) ?? []
export const saveSpin = (vehicle: VehicleKey, frames: Blob[]) => run("readwrite", (s) => s.put(frames, keyOf(vehicle)))
export const deleteSpin = (vehicle: VehicleKey) => run("readwrite", (s) => s.delete(keyOf(vehicle)))

function toJpeg(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(msg("Imagem inválida")))), "image/jpeg", 0.82)
  )
}

async function framesFromImages(files: File[], onProgress: (done: number, total: number) => void) {
  // As câmeras numeram as fotos em sequência; a data desempata quando o nome é o mesmo.
  const sorted = [...files].sort(
    (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.lastModified - b.lastModified
  )
  const frames: Blob[] = []
  for (const file of sorted.slice(0, MAX_FRAMES)) {
    const bitmap = await createImageBitmap(file)
    frames.push(await toJpeg(bitmap, bitmap.width, bitmap.height))
    bitmap.close()
    onProgress(frames.length, Math.min(sorted.length, MAX_FRAMES))
  }
  return frames
}

async function framesFromVideo(file: File, onProgress: (done: number, total: number) => void) {
  const video = document.createElement("video")
  const url = URL.createObjectURL(file)
  const once = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(msg("O vídeo não respondeu"))), 15000)
      const finish = (action: () => void) => () => {
        clearTimeout(timer)
        action()
      }
      video.addEventListener(event, finish(resolve), { once: true })
      video.addEventListener(
        "error",
        finish(() => reject(new Error(msg("Formato de vídeo não aceito")))),
        { once: true }
      )
    })
  try {
    video.muted = true
    video.playsInline = true
    video.preload = "auto"
    const ready = once("loadeddata")
    video.src = url
    await ready
    if (!Number.isFinite(video.duration) || video.duration <= 0)
      throw new Error(msg("Não foi possível ler a duração do vídeo"))
    const frames: Blob[] = []
    for (let i = 0; i < VIDEO_FRAMES; i++) {
      const seeked = once("seeked")
      // Um pouco depois do instante zero: pedir a posição atual não dispara o evento.
      video.currentTime = ((i + 0.5) / VIDEO_FRAMES) * video.duration
      await seeked
      frames.push(await toJpeg(video, video.videoWidth, video.videoHeight))
      onProgress(i + 1, VIDEO_FRAMES)
    }
    return frames
  } finally {
    video.removeAttribute("src")
    video.load()
    URL.revokeObjectURL(url)
  }
}

export function createSpin(files: File[], onProgress: (done: number, total: number) => void) {
  const video = files.find((f) => f.type.startsWith("video/"))
  return video
    ? framesFromVideo(video, onProgress)
    : framesFromImages(
        files.filter((f) => f.type.startsWith("image/")),
        onProgress
      )
}
