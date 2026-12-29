"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MapPin, Mic, Paperclip, Phone, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react"
import { Mascot, type MascotMood } from "@/components/mascot/mascot"
import { Button } from "@/components/ui/button"
import { InsightList } from "@/components/vehicle-insights/model-sheet"
import { ActionCard } from "./action-card"
import { Input } from "@/components/ui/input"
import { ACCEPTED_FILES } from "@/lib/assistant/attachments"
import type { Place } from "@/lib/assistant/places"
import { getReminders } from "@/lib/assistant/reminders"
import { useAssistant, type ChatMessage } from "@/lib/assistant/use-assistant"
import { useVoice } from "@/lib/assistant/voice"
import { msg, useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/** Telas em que o botão flutuante não aparece. */
const HIDDEN_ON: string[] = []
const SOUND_KEY = "autogest_assistant_sound"
const DISMISSED_KEY = "autogest_assistant_dismissed"
const MAX_FILES = 4

/** `command` é o pedido em português que a mascote entende sem IA; o rótulo muda com o idioma. */
const suggestions: Record<"on" | "local", { label: string; command?: string }[]> = {
  on: [
    { label: msg("Ouvi um barulho no carro") },
    { label: msg("Problemas comuns do meu carro") },
    { label: msg("Quando devo trocar o óleo?") },
    { label: msg("Quanto gastei este mês?") },
    { label: msg("Lava-jato perto de mim") },
  ],
  local: [
    { label: msg("Registrar abastecimento"), command: "abasteci" },
    { label: msg("Problemas comuns do meu carro"), command: "problemas" },
    { label: msg("Meus alertas"), command: "meus alertas" },
    { label: msg("Resumo dos gastos"), command: "resumo" },
    { label: msg("Lava-jato perto de mim"), command: "lava-jato" },
  ],
}

const listenErrors: Record<string, string> = {
  "not-allowed": msg("Libere o microfone nas permissões do navegador para falar comigo."),
  "no-speech": msg("Não ouvi nada. Tente de novo."),
}

export function Assistant() {
  const i18n = useI18n()
  const { t } = i18n
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [sound, setSound] = useState(false)
  const [notice, setNotice] = useState("")
  const [dismissed, setDismissed] = useState<string[]>([])
  const voice = useVoice()
  /** A pessoa falou, então a resposta também vem em voz. */
  const spokeLast = useRef(false)
  const soundRef = useRef(sound)
  soundRef.current = sound
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const { speak, stopSpeaking } = voice
  const onReply = useCallback(
    (reply: string) => {
      if (soundRef.current || spokeLast.current) speak(reply)
    },
    [speak]
  )
  const { vehicles, messages, busy, ai, send, reset, finishAction, submitCode } = useAssistant({ onReply })

  useEffect(() => {
    setSound(localStorage.getItem(SOUND_KEY) === "on")
    try {
      setDismissed(JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]"))
    } catch {
      // Valor antigo ou corrompido: mostra os avisos de novo.
    }
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages, open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const reminders = getReminders(vehicles, i18n)
  const reminder = reminders.find((r) => !dismissed.includes(r.id))
  const waiting = messages.some((m) => m.action?.status === "pending")
  const last = messages.at(-1)
  /** Comemora logo depois de salvar, até a conversa seguir. */
  const justSaved = messages.slice(-2).some((m) => m.action?.status === "saved")
  const streaming = busy && !waiting && last?.role === "assistant" && Boolean(last.text)

  const mood: MascotMood = voice.listening
    ? "listening"
    : voice.speaking || streaming
      ? "talking"
      : busy && !waiting
        ? "thinking"
        : justSaved
          ? "happy"
          : !open && reminder
            ? "alert"
            : "idle"

  const close = () => {
    setOpen(false)
    stopSpeaking()
    voice.stopListening()
  }

  const submit = (message = text, command = message) => {
    if (busy || (!message.trim() && !files.length)) return
    stopSpeaking()
    setNotice("")
    send(message, files, command)
    setText("")
    setFiles([])
  }

  const toggleListening = () => {
    if (voice.listening) return voice.stopListening()
    setNotice("")
    voice.listen(
      (heard, final) => {
        setText(heard)
        if (!final) return
        spokeLast.current = true
        submit(heard)
      },
      (code) => {
        const message = listenErrors[code] ?? msg("Não consegui ouvir agora. Você pode escrever.")
        setNotice(t(message))
      }
    )
  }

  const toggleSound = () => {
    localStorage.setItem(SOUND_KEY, sound ? "off" : "on")
    setSound(!sound)
    if (sound) {
      spokeLast.current = false
      stopSpeaking()
    }
  }

  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-100)
    setDismissed(next)
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
  }

  if (HIDDEN_ON.includes(pathname)) return null

  if (!open) {
    return (
      <div className="fixed bottom-4 end-4 z-40 flex flex-col items-end gap-2">
        {reminder && (
          <div className="relative max-w-64 rounded-2xl rounded-ee-sm border border-border bg-popover p-3 pe-9 text-sm text-popover-foreground shadow-lg">
            <Link href={reminder.href} className="hover:underline">{reminder.text}</Link>
            <button
              type="button"
              aria-label={t("Dispensar aviso")}
              onClick={() => dismiss(reminder.id)}
              className="absolute end-1 top-1 flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("Falar com a Biela, a assistente")}
          className="rounded-full border border-border bg-card p-1.5 shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Mascot mood={mood} className="h-16 w-16" />
        </button>
      </div>
    )
  }

  return (
    <section
      role="dialog"
      aria-label={t("Conversa com a Biela")}
      onKeyDown={(e) => e.key === "Escape" && close()}
      className="fixed inset-0 z-50 flex flex-col bg-background sm:inset-auto sm:bottom-4 sm:end-4 sm:h-[min(680px,calc(100dvh-6rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl"
    >
      <header className="flex items-center gap-1 border-b border-border px-3 py-2">
        <div className="me-auto min-w-0">
          <h2 className="font-semibold text-foreground">Biela</h2>
          <p className="truncate text-xs text-muted-foreground" aria-live="polite">
            {voice.listening ? t("Ouvindo você…") : waiting ? t("Esperando sua conferência") : busy ? t("Pensando…") : t("Sua assistente de carro")}
          </p>
        </div>
        {voice.canSpeak && (
          <Button variant="ghost" size="icon" onClick={toggleSound} aria-pressed={sound} aria-label={t("Ler respostas em voz alta")}>
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={() => { stopSpeaking(); reset() }} disabled={!messages.length} aria-label={t("Nova conversa")}>
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={close} aria-label={t("Fechar")}>
          <X className="h-5 w-5" />
        </Button>
      </header>

      <div className="flex justify-center border-b border-border bg-card/40">
        <Mascot mood={mood} className={cn("transition-all", messages.length ? "h-24 w-24" : "h-40 w-40")} />
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3" role="log" aria-live="polite">
        {messages.length === 0 && (
          <>
            <Bubble>{t("Oi, eu sou a Biela! Posso registrar gastos, procurar no manual do seu carro e achar serviços perto de você. Como posso ajudar?")}</Bubble>
            {reminders.slice(0, 3).map((r) => (
              <Link
                key={r.id}
                href={r.href}
                onClick={close}
                className="block rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-foreground hover:border-accent"
              >
                {r.text}
              </Link>
            ))}
            {ai !== "checking" && (
              <div className="flex flex-wrap gap-2">
                {suggestions[ai === "on" ? "on" : "local"].map(({ label, command }) => (
                  <Button key={label} variant="outline" size="sm" className="rounded-full" onClick={() => submit(t(label), command)}>
                    {t(label)}
                  </Button>
                ))}
              </div>
            )}
          </>
        )}
        {messages.map((message) => (
          <Message key={message.id} message={message}>
            {message.action && (
              <ActionCard action={message.action} vehicles={vehicles} onFinish={(input) => finishAction(message.id, input)} />
            )}
          </Message>
        ))}
        {ai === "needs_code" && <CodeForm onSubmit={submitCode} />}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          spokeLast.current = false
          submit()
        }}
        className="border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {notice && <p role="alert" className="mb-2 text-xs text-accent">{notice}</p>}
        {files.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2">
            {files.map((file, i) => (
              <li key={i} className="flex max-w-full items-center gap-1 rounded-lg bg-secondary ps-2 text-xs">
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  aria-label={t("Remover {name}", { name: file.name })}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-1">
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_FILES}
            multiple
            hidden
            onChange={(e) => {
              const chosen = [...files, ...Array.from(e.target.files ?? [])]
              if (chosen.length > MAX_FILES) setNotice(t("Envie até {max} arquivos por vez.", { max: MAX_FILES }))
              setFiles(chosen.slice(0, MAX_FILES))
              e.target.value = ""
            }}
          />
          <Button type="button" variant="ghost" size="icon" onClick={() => fileRef.current?.click()} aria-label={t("Anexar foto ou PDF")}>
            <Paperclip className="h-5 w-5" />
          </Button>
          <textarea
            ref={inputRef}
            value={text}
            rows={1}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }}
            placeholder={t("Escreva para a Biela")}
            aria-label={t("Mensagem")}
            className="field-sizing-content max-h-32 min-h-9 flex-1 resize-none rounded-lg border border-input bg-input px-3 py-1.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
          {voice.canListen && !text.trim() && !files.length ? (
            <Button type="button" size="icon" disabled={busy} onClick={toggleListening} aria-label={voice.listening ? t("Parar de ouvir") : t("Falar")}>
              {voice.listening ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
            </Button>
          ) : (
            <Button type="submit" size="icon" disabled={busy || (!text.trim() && !files.length)} aria-label={t("Enviar")}>
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}

function Bubble({ children, own, error }: { children: React.ReactNode; own?: boolean; error?: boolean }) {
  return (
    <div
      className={cn(
        "w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm",
        own ? "ms-auto rounded-ee-sm bg-primary text-primary-foreground" : "rounded-es-sm bg-secondary text-secondary-foreground",
        error && "border border-destructive/60"
      )}
    >
      {children}
    </div>
  )
}

function Message({ message, children }: { message: ChatMessage; children?: React.ReactNode }) {
  const { t } = useI18n()
  const { text, files, places, insights, manual, role, error } = message
  return (
    <>
      {(text || files?.length) && (
        <Bubble own={role === "user"} error={error}>
          {files?.map((name, i) => (
            <span key={i} className="flex items-center gap-1 text-xs opacity-90">
              <Paperclip className="h-3 w-3 shrink-0" />
              <span className="truncate">{name}</span>
            </span>
          ))}
          {text}
        </Bubble>
      )}
      {children}
      {manual && (
        <ul className="space-y-2">
          {manual.hits.map((hit) => (
            <li key={hit.page} className="rounded-xl border border-border bg-card p-3 text-sm">
              <p className="text-xs font-semibold text-primary">{t("Página {page}", { page: hit.page })}</p>
              <p className="mt-1 text-muted-foreground">{hit.snippet}</p>
            </li>
          ))}
        </ul>
      )}
      {insights && (
        <div className="rounded-xl border border-border bg-card p-3">
          <InsightList items={insights} />
        </div>
      )}
      {places && <Places {...places} />}
    </>
  )
}

function Places({ label, items }: { label: string; items: Place[] }) {
  const { t, formatNumber } = useI18n()
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
      <ul className="mt-2 divide-y divide-border">
        {items.map((place) => (
          <li key={place.id} className="py-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium text-foreground">{place.name || t("Sem nome no mapa")}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatNumber(place.distanceKm)} km</span>
            </div>
            <p className="text-xs text-muted-foreground">{place.address}</p>
            {place.openingHours && <p className="text-xs text-muted-foreground">{t("Horário no mapa: {hours}", { hours: place.openingHours })}</p>}
            <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-primary">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 py-1 hover:underline"
              >
                <MapPin className="h-3 w-3" /> {t("Como chegar")}
              </a>
              {place.phone && (
                <a href={`tel:${place.phone.split(";")[0].replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 py-1 hover:underline">
                  <Phone className="h-3 w-3" /> {t("Ligar")}
                </a>
              )}
              {place.shopSlug && (
                <Link href={`/lojas/${place.shopSlug}`} className="py-1 font-semibold hover:underline">{t("Ver loja no AutoGest")}</Link>
              )}
              {place.website && (
                <a href={place.website} target="_blank" rel="noreferrer" className="py-1 hover:underline">{t("Site")}</a>
              )}
            </div>
          </li>
        ))}
      </ul>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="mt-1 block text-[11px] text-muted-foreground hover:underline"
      >
        {t("© colaboradores do OpenStreetMap")}
      </a>
    </div>
  )
}

function CodeForm({ onSubmit }: { onSubmit: (code: string) => Promise<boolean> }) {
  const { t } = useI18n()
  const [code, setCode] = useState("")
  const [wrong, setWrong] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setWrong(!(await onSubmit(code.trim())))
      }}
      className="rounded-xl border border-border bg-card p-3 text-sm"
    >
      <label htmlFor="assistant-code" className="text-muted-foreground">
        {t("Tem o código de acesso? Com ele eu converso livremente e leio fotos.")}
      </label>
      <div className="mt-2 flex gap-2">
        <Input
          id="assistant-code"
          type="password"
          required
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="bg-input"
        />
        <Button type="submit" size="sm" className="h-9">{t("Liberar")}</Button>
      </div>
      {wrong && <p role="alert" className="mt-2 text-xs text-destructive">{t("Esse código não confere.")}</p>}
    </form>
  )
}
