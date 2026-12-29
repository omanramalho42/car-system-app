"use client"

import { Badge } from "@/components/ui/badge"
import { isExpired, statusLabel } from "@/lib/quotes/format"
import type { QuoteStatus as Status } from "@/lib/quotes/types"
import { useI18n } from "@/lib/i18n"

export function QuoteStatus({
  quote,
  viewer,
}: {
  quote: { status: Status; validUntil: string | null }
  viewer: "customer" | "shop"
}) {
  const { t } = useI18n()
  // Destaca só o que depende de quem está olhando.
  const needsAction = !isExpired(quote) && quote.status === (viewer === "shop" ? "requested" : "sent")
  return (
    <Badge variant={needsAction ? "default" : quote.status === "approved" ? "outline" : "secondary"}>
      {t(statusLabel(quote, viewer))}
    </Badge>
  )
}
