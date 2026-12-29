import { msg } from "@/lib/i18n/translator"
import type { QuoteItemContent, QuoteStatus } from "./types"

type Priced = Pick<QuoteItemContent, "kind" | "quantity" | "unitPriceCents" | "suppliedBy">

export const lineTotal = (item: Pick<Priced, "quantity" | "unitPriceCents">) => item.quantity * (item.unitPriceCents ?? 0)

/** Peças que o cliente compra ficam fora do total, porque ele não paga esse valor à oficina. */
export function quoteTotals(items: Priced[]) {
  const sum = (list: Priced[]) => list.reduce((total, item) => total + lineTotal(item), 0)
  const services = sum(items.filter((item) => item.kind === "service"))
  const parts = sum(items.filter((item) => item.kind === "part" && item.suppliedBy === "shop"))
  const customerParts = sum(items.filter((item) => item.kind === "part" && item.suppliedBy === "customer"))
  return { services, parts, customerParts, total: services + parts }
}

const TIME_ZONE = "America/Sao_Paulo"

/** Hoje no Brasil, como "2026-12-29". O servidor roda em UTC e viraria o dia às 21h. */
export const todayInBrazil = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now)

export const isExpired = (quote: { status: QuoteStatus; validUntil: string | null }, today = todayInBrazil()) =>
  quote.status === "sent" && quote.validUntil !== null && quote.validUntil < today

export function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Fuso fixo, para o servidor e o navegador escreverem a mesma data. */
export const formatDay = (day: string, locale: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" })
export const formatInstant = (date: Date, locale: string) => date.toLocaleDateString(locale, { timeZone: TIME_ZONE })

export const vehicleName = (quote: { vehicleMake: string; vehicleModel: string; vehicleYear: number }) =>
  `${quote.vehicleMake} ${quote.vehicleModel} ${quote.vehicleYear}`

const customerLabels: Record<QuoteStatus, string> = {
  requested: msg("Aguardando a oficina"),
  sent: msg("Aguardando sua resposta"),
  approved: msg("Aprovado"),
  declined: msg("Recusado"),
  cancelled: msg("Cancelado"),
}

const shopLabels: Record<QuoteStatus, string> = {
  ...customerLabels,
  requested: msg("Novo pedido"),
  sent: msg("Aguardando o cliente"),
}

export function statusLabel(
  quote: { status: QuoteStatus; validUntil: string | null },
  viewer: "customer" | "shop"
) {
  if (isExpired(quote)) return msg("Vencido")
  return (viewer === "shop" ? shopLabels : customerLabels)[quote.status]
}
