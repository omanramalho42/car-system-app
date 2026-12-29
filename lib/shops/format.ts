import type { Translator } from "@/lib/i18n/translator"
import type { priceType } from "@/lib/db/schema"

export type PriceType = (typeof priceType.enumValues)[number]

export function formatPrice(
  item: { priceType: PriceType; priceCents: number | null },
  { t, formatCurrency }: Pick<Translator, "t" | "formatCurrency">
) {
  if (item.priceType === "quote" || item.priceCents === null) return t("Sob orçamento")
  const price = formatCurrency(item.priceCents / 100)
  return item.priceType === "from" ? t("A partir de {price}", { price }) : price
}

/** Lê "1.234,56", "1234,5", "R$ 80" ou "80.50". Devolve nulo se não for um valor. */
export function parsePrice(value: string) {
  const clean = value.replace(/R\$|\s/g, "")
  let normalized: string
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(clean)) normalized = clean.replace(/\./g, "").replace(",", ".")
  else if (/^\d+\.\d{1,2}$/.test(clean)) normalized = clean
  else return null
  return Math.round(Number(normalized) * 100)
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours} h` : "", rest ? `${rest} min` : ""].filter(Boolean).join(" ")
}

export function formatDistance(km: number, { formatNumber }: Pick<Translator, "formatNumber">) {
  return km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${formatNumber(km, { maximumFractionDigits: 1 })} km`
}

export function formatPhone(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 11)
  if (d.length < 3) return d
  const split = d.length > 10 ? 7 : 6
  return `(${d.slice(0, 2)}) ${d.slice(2, split)}${d.length > split ? `-${d.slice(split)}` : ""}`
}

export function formatZip(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export function slugify(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "loja"
  )
}
