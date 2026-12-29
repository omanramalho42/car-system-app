import "server-only"
import { cache } from "react"
import { cookies, headers } from "next/headers"
import { isLocale, LOCALE_COOKIE, matchLocale } from "./locales"
import { createTranslator, type Messages } from "./translator"

/** Idioma desta visita: o escolhido pela pessoa ou, no primeiro acesso, o do navegador. */
export const getI18n = cache(async () => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value
  const chosen = isLocale(saved)
  const locale = chosen ? saved : matchLocale((await headers()).get("accept-language"))
  const messages: Messages = (await import(`./messages/${locale}.json`)).default
  return { ...createTranslator(locale, messages), messages, chosen }
})
