"use client"

import { useI18n } from "@/lib/i18n"
import { formatInstant, vehicleName } from "@/lib/quotes/format"

export function RequestSummary({
  quote,
}: {
  quote: {
    vehicleMake: string
    vehicleModel: string
    vehicleYear: number
    vehiclePlate: string | null
    vehicleMileage: number | null
    problem: string
    createdAt: Date
  }
}) {
  const { t, formatNumber, locale } = useI18n()
  const details = [
    quote.vehiclePlate && t("Placa {plate}", { plate: quote.vehiclePlate }),
    quote.vehicleMileage !== null && t("{km} km", { km: formatNumber(quote.vehicleMileage) }),
    t("Pedido em {date}", { date: formatInstant(quote.createdAt, locale) }),
  ].filter(Boolean)
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="break-words font-bold text-foreground">{vehicleName(quote)}</h2>
      <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
        {details.map((detail) => (
          <span key={String(detail)}>{detail}</span>
        ))}
      </p>
      <p className="mt-3 max-w-prose whitespace-pre-line break-words text-foreground">{quote.problem}</p>
    </section>
  )
}
