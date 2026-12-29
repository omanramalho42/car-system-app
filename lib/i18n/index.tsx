"use client"

import { createContext, useCallback, useContext, useMemo, useTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { DirectionProvider } from "@radix-ui/react-direction"
import { setActiveTranslator } from "./active"
import { LOCALE_COOKIE, type Locale } from "./locales"
import { createTranslator, type Messages, type Translator } from "./translator"

export { msg } from "./translator"

interface I18nContextValue extends Translator {
  /** Falso até a pessoa escolher o idioma no primeiro acesso. */
  chosen: boolean
  setLocale: (locale: Locale) => void
  /** Verdadeiro enquanto o novo idioma carrega. */
  changing: boolean
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({
  locale,
  messages,
  chosen,
  children,
}: {
  locale: Locale
  messages: Messages
  chosen: boolean
  children: ReactNode
}) {
  const router = useRouter()
  const [changing, startTransition] = useTransition()

  const setLocale = useCallback(
    (next: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      startTransition(() => router.refresh())
    },
    [router]
  )

  const translator = useMemo(() => createTranslator(locale, messages), [locale, messages])
  // Durante a renderização, para que os filhos já formatem datas no idioma novo.
  setActiveTranslator(translator)

  const value = useMemo(
    () => ({ ...translator, chosen, setLocale, changing }),
    [translator, chosen, setLocale, changing]
  )

  return (
    <DirectionProvider dir={translator.dir}>
      <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
    </DirectionProvider>
  )
}

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error("useI18n precisa estar dentro de I18nProvider")
  return value
}
