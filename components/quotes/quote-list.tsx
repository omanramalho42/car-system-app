"use client"

import Link from "next/link"
import { useI18n } from "@/lib/i18n"
import { formatInstant, vehicleName } from "@/lib/quotes/format"
import type { QuoteStatus as Status } from "@/lib/quotes/types"
import { QuoteStatus } from "./quote-status"

export interface QuoteListItem {
  id: string
  href: string
  /** Quem está do outro lado: a loja para o cliente, o cliente para a loja. */
  party: string
  status: Status
  validUntil: string | null
  vehicleMake: string
  vehicleModel: string
  vehicleYear: number
  problem: string
  createdAt: Date
}

export function QuoteList({ quotes, viewer }: { quotes: QuoteListItem[]; viewer: "customer" | "shop" }) {
  const { locale } = useI18n()
  return (
    <ul className="flex flex-col gap-3">
      {quotes.map((quote) => (
        <li key={quote.id}>
          <Link
            href={quote.href}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary"
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words font-bold text-foreground">{vehicleName(quote)}</span>
              <QuoteStatus quote={quote} viewer={viewer} />
            </span>
            <span className="line-clamp-2 break-words text-sm text-foreground">{quote.problem}</span>
            <span className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <span className="min-w-0 break-words">{quote.party}</span>
              <span className="tabular-nums">{formatInstant(quote.createdAt, locale)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
