import { activeTranslator } from "./i18n/active"

/** "2026-12-26" é uma data local. `new Date()` leria como UTC e mostraria o dia anterior no Brasil. */
export function parseLocalDate(date: string) {
  return new Date(date.includes("T") ? date : `${date}T00:00:00`)
}

/** No idioma escolhido no app. */
export function formatDate(date: string) {
  return parseLocalDate(date).toLocaleDateString(activeTranslator().locale)
}

/** Dia de hoje no fuso do usuário, no formato dos campos de data. */
export function localToday() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const BUSINESS_TIME_ZONE = "America/Sao_Paulo"

/** Hoje no horário de Brasília. Dá o mesmo resultado no servidor e no navegador. */
export const businessToday = () => new Date().toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE })

/** Dia de um instante gravado no banco, também igual no servidor e no navegador. */
export const formatDay = (instant: Date | string, locale: string) =>
  new Date(instant).toLocaleDateString(locale, { timeZone: BUSINESS_TIME_ZONE })
