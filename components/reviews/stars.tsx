"use client"

import { Star } from "lucide-react"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function Stars({ rating, className }: { rating: number; className?: string }) {
  const { t } = useI18n()
  return (
    <span role="img" aria-label={t("Nota {rating} de 5", { rating })} className={cn("inline-flex gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-4", n <= rating ? "fill-accent text-accent" : "text-muted-foreground/50")} />
      ))}
    </span>
  )
}

export function RatingSummary({ average, total, className }: { average: number; total: number; className?: string }) {
  const { t, formatNumber } = useI18n()
  return (
    <p className={cn("flex items-center gap-1.5 text-sm text-foreground", className)}>
      <Star className="size-4 fill-accent text-accent" aria-hidden />
      <span className="font-bold tabular-nums">
        {formatNumber(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
      </span>
      <span className="text-muted-foreground">{t("{count} avaliações", { count: total })}</span>
    </p>
  )
}
