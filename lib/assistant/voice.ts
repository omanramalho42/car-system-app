import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"

interface Recognition {
  lang: string
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

function recognitionClass() {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const never = () => () => {}
const pageLanguage = () => document.documentElement.lang || "pt-BR"

/** Fala e escuta do próprio navegador: sem custo e sem chave. O Firefox ainda não escuta. */
export function useVoice() {
  const canListen = useSyncExternalStore(never, () => Boolean(recognitionClass()), () => false)
  const canSpeak = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const recognition = useRef<Recognition | null>(null)

  const stopSpeaking = useCallback(() => {
    if ("speechSynthesis" in window) speechSynthesis.cancel()
    setSpeaking(false)
  }, [])

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window) || !text.trim()) return
    speechSynthesis.cancel()
    const lang = pageLanguage()
    const voices = speechSynthesis.getVoices()
    const voice =
      voices.find((v) => v.lang.replace("_", "-") === lang) ??
      voices.find((v) => v.lang.slice(0, 2) === lang.slice(0, 2))
    // Uma frase por vez: o Chrome corta falas longas.
    const sentences = text.match(/[^.!?\n]+[.!?]*/g)?.filter((s) => s.trim()) ?? [text]
    sentences.forEach((sentence, i) => {
      const utterance = new SpeechSynthesisUtterance(sentence.trim())
      utterance.lang = lang
      if (voice) utterance.voice = voice
      utterance.pitch = 1.15
      if (i === 0) utterance.onstart = () => setSpeaking(true)
      if (i === sentences.length - 1) utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => setSpeaking(false)
      speechSynthesis.speak(utterance)
    })
  }, [])

  const listen = useCallback(
    (onText: (text: string, final: boolean) => void, onError: (code: string) => void) => {
      const Class = recognitionClass()
      if (!Class) return
      stopSpeaking()
      const instance = new Class()
      recognition.current = instance
      instance.lang = pageLanguage()
      instance.interimResults = true
      instance.onresult = ({ results }) => {
        const parts = Array.from(results)
        onText(parts.map((r) => r[0].transcript).join(""), parts.every((r) => r.isFinal))
      }
      instance.onerror = ({ error }) => {
        if (error !== "aborted") onError(error)
      }
      instance.onend = () => setListening(false)
      instance.start()
      setListening(true)
    },
    [stopSpeaking]
  )

  const stopListening = useCallback(() => recognition.current?.stop(), [])

  useEffect(
    () => () => {
      recognition.current?.abort()
      if ("speechSynthesis" in window) speechSynthesis.cancel()
    },
    []
  )

  return { canListen, canSpeak, listening, speaking, speak, stopSpeaking, listen, stopListening }
}
