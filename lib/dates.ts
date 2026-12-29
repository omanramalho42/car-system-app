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
