import { useCallback, useEffect, useRef, useState } from "react"
import type { BetaContentBlockParam, BetaMessageParam, BetaToolResultBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages"
import { averageConsumption } from "@/lib/fuel"
import { msg, useI18n } from "@/lib/i18n"
import { localToday } from "@/lib/dates"
import { manualKey } from "@/lib/manual/manager"
import { usePersonalVehicles, vehicleStore } from "@/lib/vehicle-store"
import { AttachmentFailure, toContentBlock, type AttachmentError } from "./attachments"
import { fold, parseLocal } from "./local"
import { findPlaces, placeLabels, type Place, type PlacesError } from "./places"
import { currentOdometer } from "@/lib/mileage"
import type { VehicleInsight } from "@/lib/vehicle-insights"
import { getReminders, vehicleName } from "./reminders"
import { applyAction, findVehicle, lookUpManual, readInsights, readRecords, type ActionInput, type ManualHit } from "./run-tools"
import { isAction, toolSchemas, type ActionName, type QueryName } from "./tools"

export interface PendingAction {
  name: ActionName
  draft: Record<string, unknown>
  status: "pending" | "saved" | "cancelled"
}

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  text: string
  files?: string[]
  action?: PendingAction
  places?: { label: string; items: Place[] }
  manual?: { vehicle: string; query: string; hits: ManualHit[] }
  insights?: VehicleInsight[]
  error?: boolean
}

export type AiStatus = "checking" | "off" | "needs_code" | "on"

const CLOSED = "A conversa foi encerrada."
const CODE_KEY = "autogest_assistant_code"
const MAX_ROUNDS = 8
/** A hospedagem recusa corpos acima de 4,5 MB. */
const MAX_BODY = 4_200_000

const attachmentErrors: Record<AttachmentError, string> = {
  unsupported: msg("Só consigo ler fotos e arquivos PDF."),
  pdf_too_large: msg("Esse PDF é grande demais para mim. O limite é 2,5 MB. Para o manual do carro, use a aba Manual do veículo."),
  unreadable: msg("Não consegui abrir essa foto. Tente tirar outra ou enviar em JPG ou PNG."),
}

const placesErrors: Record<PlacesError, string> = {
  location_denied: msg("Não tenho acesso à sua localização. Me diga a cidade ou o bairro, por exemplo: lava-jato em Goiânia."),
  city_not_found: msg("Não encontrei esse lugar no mapa. Tente escrever a cidade e o estado."),
  unavailable: msg("O mapa não respondeu agora. Tente de novo em alguns instantes."),
}

const serverErrors: Record<string, string> = {
  busy: msg("Estou com muitos pedidos agora. Tente de novo em um minuto."),
  access_denied: msg("O código de acesso não vale mais. Informe o código de novo."),
  not_configured: msg("A minha inteligência artificial está desligada no momento."),
  too_long: msg("Nossa conversa ficou grande demais. Comece uma nova pelo botão no topo."),
}
const CONNECTION_ERROR = msg("Não consegui responder agora. Verifique a conexão e tente de novo.")

const HELP = msg(`Sem a inteligência artificial ligada, eu entendo comandos simples. Experimente:
"abasteci 40 litros por 250 reais com 82.000 km"
"gastei 300 reais na revisão"
"me lembre de trocar o óleo com 80 mil km"
"manual: pressão dos pneus"
"lava-jato em Goiânia"
"meus alertas" ou "resumo dos gastos"`)

class ServerError extends Error {}

const readCode = () => localStorage.getItem(CODE_KEY) ?? ""

/** Veículo da tela aberta, se for um dos veículos pessoais. */
function openVehicle() {
  const key = window.location.pathname.match(/^\/veiculos\/([^/]+)/)?.[1]
  return key && findVehicle(key) ? key : undefined
}

function guessVehicle(text: string) {
  const vehicles = vehicleStore.getSnapshot()
  const words = fold(text)
  const named = vehicles.find((v) => words.includes(fold(v.modelName)))
  if (named) return manualKey(named)
  return openVehicle() ?? (vehicles.length === 1 ? manualKey(vehicles[0]) : undefined)
}

function buildContext() {
  const vehicles = vehicleStore.getSnapshot().map((v) => ({
    chave: manualKey(v),
    nome: vehicleName(v),
    versao: v.version,
    quilometragem: currentOdometer(v),
    alertasPendentes: v.alerts
      .filter((a) => !a.completed)
      .map(({ title, dueDate, dueMileage, severity }) => ({ title, dueDate, dueMileage, severity })),
  }))
  return `<contexto>\nHoje: ${localToday()}\nVeículo na tela: ${openVehicle() ?? "nenhum"}\n<veiculos>${JSON.stringify(vehicles)}</veiculos>\n</contexto>`
}

export function useAssistant({ onReply }: { onReply: (text: string) => void }) {
  const vehicles = usePersonalVehicles()
  const i18n = useI18n()
  const { t, formatNumber, formatCurrency } = i18n
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)
  const [ai, setAi] = useState<AiStatus>("checking")
  /** Histórico enviado à IA. Só cresce: editar turnos antigos invalida o raciocínio guardado neles. */
  const history = useRef<BetaMessageParam[]>([])
  const waiting = useRef(new Map<string, (result: string) => void>())
  const abort = useRef<AbortController | null>(null)

  const checkAccess = useCallback(async (code: string) => {
    try {
      const res = await fetch("/api/assistant", { headers: { "x-assistant-code": encodeURIComponent(code) } })
      const { configured, allowed } = await res.json()
      setAi(allowed ? "on" : configured ? "needs_code" : "off")
      return Boolean(allowed)
    } catch {
      setAi("off")
      return false
    }
  }, [])

  useEffect(() => {
    checkAccess(readCode())
    return () => abort.current?.abort()
  }, [checkAccess])

  const add = useCallback((message: Omit<ChatMessage, "id">) => {
    const id = crypto.randomUUID()
    setMessages((all) => [...all, { ...message, id }])
    return id
  }, [])

  const update = useCallback((id: string, changes: Partial<ChatMessage>) => {
    setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...changes } : m)))
  }, [])

  const say = useCallback(
    (text: string, extra: Partial<ChatMessage> = {}) => {
      add({ role: "assistant", text, ...extra })
      onReply(text)
    },
    [add, onReply]
  )

  const showPlaces = async (kind: Parameters<typeof findPlaces>[0], city?: string, specialty?: string) => {
    const result = await findPlaces(kind, city, specialty)
    if ("places" in result && result.places.length) {
      add({ role: "assistant", text: "", places: { label: t(placeLabels[kind]), items: result.places } })
    }
    return result
  }

  /** Mostra o cartão e espera a pessoa salvar ou cancelar. */
  const proposeAction = (name: ActionName, draft: Record<string, unknown>) =>
    new Promise<string>((resolve) => {
      const id = add({ role: "assistant", text: "", action: { name, draft, status: "pending" } })
      waiting.current.set(id, resolve)
    })

  const finishAction = (id: string, input: ActionInput | null) => {
    const action = messages.find((m) => m.id === id)?.action
    if (action?.status !== "pending") return
    const saved = input !== null && applyAction(action.name, input)
    update(id, { action: { ...action, draft: saved ? input : action.draft, status: saved ? "saved" : "cancelled" } })
    const done = waiting.current.get(id)
    waiting.current.delete(id)
    done?.(saved ? `Salvo pela pessoa com estes valores: ${JSON.stringify(input)}` : "A pessoa cancelou. Nada foi salvo.")
  }

  async function runTool(name: string, input: unknown): Promise<{ content: string; is_error?: boolean }> {
    const schema = toolSchemas[name as keyof typeof toolSchemas]
    const parsed = schema?.safeParse(input)
    if (!parsed?.success) {
      return { content: `Entrada inválida: ${parsed?.error.message ?? "ferramenta desconhecida"}`, is_error: true }
    }
    const data = parsed.data as Record<string, string>
    if (data.vehicle && !findVehicle(data.vehicle)) {
      return { content: "Veículo não encontrado. Use uma chave da lista <veiculos> mais recente.", is_error: true }
    }
    if (isAction(name)) return { content: await proposeAction(name, data) }
    switch (name as QueryName) {
      case "get_vehicle_records":
        return { content: JSON.stringify(readRecords(data.vehicle)) }
      case "get_model_insights": {
        const found = readInsights(data.vehicle)!
        if (!found.insights.length) return { content: "Este modelo ainda não foi pesquisado. Isso não quer dizer que ele não tenha problemas." }
        add({ role: "assistant", text: "", insights: found.insights })
        return { content: JSON.stringify(found) }
      }
      case "search_manual": {
        const found = await lookUpManual(data.vehicle, data.query)
        if (!found) return { content: "O manual deste veículo não está guardado no aparelho. A pessoa pode baixar ou enviar o PDF na aba Manual." }
        if (!found.hits.length) return { content: "Nada encontrado no manual com esses termos." }
        return { content: JSON.stringify({ manual: found.title, paginas: found.hits.map(({ page, text }) => ({ page, text })) }) }
      }
      case "find_places": {
        const result = await showPlaces(data.kind as Parameters<typeof findPlaces>[0], data.city, data.specialty)
        if ("error" in result) return { content: t(placesErrors[result.error]), is_error: true }
        return { content: result.places.length ? JSON.stringify(result.places) : "Nenhum lugar encontrado no OpenStreetMap nessa região." }
      }
    }
  }

  async function runAi(text: string, attachments: BetaContentBlockParam[]) {
    const start = history.current.length
    const controller = new AbortController()
    abort.current = controller
    history.current.push({
      role: "user",
      content: [...attachments, { type: "text", text: buildContext() }, { type: "text", text }],
    })
    try {
      const { BetaMessageStream } = await import("@anthropic-ai/sdk/lib/BetaMessageStream")
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const body = JSON.stringify({ messages: history.current })
        if (new Blob([body]).size > MAX_BODY) throw new ServerError("too_long")
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-assistant-code": encodeURIComponent(readCode()) },
          body,
          signal: controller.signal,
        })
        if (!res.ok || !res.body) {
          const error = (await res.json().catch(() => null))?.error ?? "unavailable"
          if (error === "access_denied") setAi("needs_code")
          throw new ServerError(error)
        }

        let bubble: string | null = null
        const stream = BetaMessageStream.fromReadableStream(res.body)
        stream.on("text", (_, snapshot) => {
          if (bubble) update(bubble, { text: snapshot })
          else if (snapshot.trim()) bubble = add({ role: "assistant", text: snapshot })
        })
        const reply = await stream.finalMessage()
        controller.signal.throwIfAborted()

        if (reply.stop_reason === "refusal") {
          history.current.length = start
          if (bubble) update(bubble, { text: t("Não posso ajudar com isso.") })
          else add({ role: "assistant", text: t("Não posso ajudar com isso.") })
          return
        }
        const calls = reply.content.filter((b) => b.type === "tool_use")
        // Uma chamada cortada no meio pode parecer completa; só executa quando a IA terminou de pedir.
        if (calls.length && reply.stop_reason !== "tool_use") throw new ServerError("unavailable")

        const spoken = reply.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n")
        if (bubble && spoken) {
          update(bubble, { text: spoken })
          onReply(spoken)
        }
        if (!calls.length) {
          history.current.push({ role: "assistant", content: reply.content as BetaContentBlockParam[] })
          return
        }

        const results: BetaToolResultBlockParam[] = []
        for (const call of calls) {
          results.push({ type: "tool_result", tool_use_id: call.id, ...(await runTool(call.name, call.input)) })
          controller.signal.throwIfAborted()
        }
        // Os dois juntos: um pedido sem resultado deixaria o histórico inválido.
        history.current.push(
          { role: "assistant", content: reply.content as BetaContentBlockParam[] },
          { role: "user", content: results }
        )
      }
      add({ role: "assistant", text: t("Precisei parar por aqui. Pode me pedir para continuar."), error: true })
    } catch (error) {
      if (controller.signal.aborted) return
      // Sem isso, uma mensagem que o servidor recusa seria reenviada em toda pergunta seguinte.
      if (history.current.length === start + 1) history.current.length = start
      const code = error instanceof ServerError ? error.message : ""
      if (!code) console.error("Assistente: resposta interrompida", error)
      const message = serverErrors[code] ?? CONNECTION_ERROR
      add({ role: "assistant", text: t(message), error: true })
    }
  }

  async function runLocal(text: string, hasFiles: boolean) {
    if (hasFiles) {
      return say(t("Para ler fotos e comprovantes, preciso da inteligência artificial ligada. Por enquanto, me diga os valores e eu registro."))
    }
    const intent = parseLocal(text)
    const needsVehicle = intent.type !== "places" && intent.type !== "help" && intent.type !== "alerts"
    if (needsVehicle && vehicleStore.getSnapshot().length === 0) {
      return say(t("Você ainda não tem um carro salvo. Escolha o seu na tela Explorar e volte aqui."))
    }
    switch (intent.type) {
      case "action": {
        say(t("Confira os dados antes de salvar."))
        const result = await proposeAction(intent.name, { ...intent.draft, vehicle: guessVehicle(text) })
        if (result === CLOSED) return
        return say(result.startsWith("Salvo") ? t("Prontinho, está salvo!") : t("Tudo bem, não salvei nada."))
      }
      case "places": {
        const result = await showPlaces(intent.kind, intent.city)
        if ("error" in result) return say(t(placesErrors[result.error]))
        const count = result.places.length
        return say(
          count === 0
            ? t("Não encontrei nenhum nessa região do mapa.")
            : t("Estes são os que encontrei. Confirme o horário antes de sair.")
        )
      }
      case "manual": {
        const vehicle = guessVehicle(text)
        if (!vehicle) return say(t("De qual carro? Escreva o modelo junto, ou abra a tela dele e pergunte de novo."))
        if (intent.query.length < 2) return say(t("O que você quer procurar? Por exemplo: manual pressão dos pneus."))
        const found = await lookUpManual(vehicle, intent.query)
        if (!found) return say(t("O manual desse carro ainda não está guardado aqui. Baixe ou envie o PDF na aba Manual do veículo."))
        if (!found.hits.length) return say(t("Não achei isso no manual. Tente uma ou duas palavras, como óleo ou bateria."))
        return say(t("Encontrei no manual, na página {page}.", { page: found.hits[0].page }), {
          manual: { vehicle, query: intent.query, hits: found.hits },
        })
      }
      case "insights": {
        const vehicle = guessVehicle(text)
        if (!vehicle) return say(t("De qual carro? Escreva o modelo junto, ou abra a tela dele e pergunte de novo."))
        const { insights } = readInsights(vehicle)!
        if (!insights.length) {
          return say(t("Esse modelo ainda não foi pesquisado. Isso não quer dizer que ele não tenha problemas."))
        }
        return say(t("Isto é o que já pesquisamos sobre o seu modelo. Relato de dono não é defeito confirmado."), { insights })
      }
      case "alerts": {
        const reminders = getReminders(vehicleStore.getSnapshot(), i18n)
        const pending = vehicleStore.getSnapshot().flatMap((v) => v.alerts.filter((a) => !a.completed))
        if (reminders.length) return say(reminders.map((r) => r.text).join("\n"))
        return say(pending.length ? t("Nada atrasado. Alertas pendentes: {titles}.", { titles: pending.map((a) => a.title).join(", ") }) : t("Nenhum alerta pendente. Tudo em dia!"))
      }
      case "summary":
        return say(
          vehicleStore
            .getSnapshot()
            .map((v) => {
              const total = [...v.fuelRecords, ...v.invoices].reduce((sum, r) => sum + r.cost, 0)
              const average = averageConsumption(v.fuelRecords)
              const values = { name: vehicleName(v), total: formatCurrency(total) }
              return average === null
                ? t("{name}: {total} em combustível e notas.", values)
                : t("{name}: {total} em combustível e notas. Consumo médio: {average} km/L.", {
                    ...values,
                    average: formatNumber(average, { maximumFractionDigits: 1 }),
                  })
            })
            .join("\n")
        )
      case "help":
        return add({ role: "assistant", text: t(HELP) })
    }
  }

  /** `command` é o pedido em português, para as sugestões funcionarem sem IA em qualquer idioma. */
  const send = async (text: string, files: File[], command = text) => {
    if (busy || (!text.trim() && !files.length)) return
    setBusy(true)
    add({ role: "user", text: text.trim(), files: files.map((f) => f.name) })
    try {
      if (ai !== "on") return void (await runLocal(command, files.length > 0))
      const attachments = await Promise.all(files.map(toContentBlock))
      await runAi(text.trim() || t("Veja o anexo e me diga o que dá para registrar."), attachments)
    } catch (error) {
      if (!(error instanceof AttachmentFailure)) console.error("Assistente: falha", error)
      const text = error instanceof AttachmentFailure ? attachmentErrors[error.code] : CONNECTION_ERROR
      add({ role: "assistant", text: t(text), error: true })
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    abort.current?.abort()
    waiting.current.forEach((resolve) => resolve(CLOSED))
    waiting.current.clear()
    history.current = []
    setMessages([])
  }

  const submitCode = async (code: string) => {
    const allowed = await checkAccess(code)
    if (allowed) localStorage.setItem(CODE_KEY, code)
    return allowed
  }

  return { vehicles, messages, busy, ai, send, reset, finishAction, submitCode }
}
