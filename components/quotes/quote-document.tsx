"use client"

import { useI18n } from "@/lib/i18n"
import { formatDay, lineTotal, quoteTotals } from "@/lib/quotes/format"
import type { QuoteContent, QuoteItemContent } from "@/lib/quotes/types"

/** O orçamento como o cliente lê. A oficina vê a mesma coisa depois de aprovado. */
export function QuoteDocument({ quote }: { quote: QuoteContent & { validUntil: string | null } }) {
  const { t, formatCurrency, locale } = useI18n()
  const money = (cents: number) => formatCurrency(cents / 100)
  const totals = quoteTotals(quote.items)
  const customerParts = quote.items.filter((item) => item.suppliedBy === "customer")
  const terms = [
    quote.executionDays && { label: t("Prazo"), value: t("{count} dias", { count: quote.executionDays }) },
    quote.warrantyDays && { label: t("Garantia"), value: t("{count} dias", { count: quote.warrantyDays }) },
    quote.validUntil && { label: t("Válido até"), value: formatDay(quote.validUntil, locale) },
  ].filter((term) => Boolean(term)) as { label: string; value: string }[]

  return (
    <article className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 sm:p-6">
      <header>
        <h2 className="break-words text-xl font-bold text-foreground">{quote.title}</h2>
        {quote.plan && (
          <p className="mt-2 max-w-prose whitespace-pre-line break-words text-foreground">{quote.plan}</p>
        )}
      </header>

      <Lines title={t("Serviços")} items={quote.items.filter((item) => item.kind === "service")} />
      <Lines
        title={t("Peças incluídas")}
        items={quote.items.filter((item) => item.kind === "part" && item.suppliedBy === "shop")}
      />

      <dl className="flex flex-col gap-1 border-t border-border pt-4 text-sm">
        {totals.parts > 0 && (
          <>
            <Row label={t("Serviços")} value={money(totals.services)} />
            <Row label={t("Peças incluídas")} value={money(totals.parts)} />
          </>
        )}
        <div className="flex justify-between gap-4 text-lg font-bold text-foreground">
          <dt>{t("Total da oficina")}</dt>
          <dd className="tabular-nums">{money(totals.total)}</dd>
        </div>
      </dl>

      {customerParts.length > 0 && (
        <div className="rounded-lg bg-secondary p-4">
          <Lines title={t("Peças que você compra")} items={customerParts} />
          <p className="mt-3 text-sm text-muted-foreground">
            {totals.customerParts > 0
              ? t("Estimativa de {total}, fora do total da oficina.", { total: money(totals.customerParts) })
              : t("O valor destas peças não está no total da oficina.")}
          </p>
        </div>
      )}

      {terms.length > 0 && (
        <dl className="flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-4 text-sm">
          {terms.map((term) => (
            <div key={term.label}>
              <dt className="text-muted-foreground">{term.label}</dt>
              <dd className="font-medium text-foreground">{term.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-muted-foreground">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

function Lines({ title, items }: { title: string; items: QuoteItemContent[] }) {
  const { t, formatCurrency } = useI18n()
  if (items.length === 0) return null
  return (
    <section>
      <h3 className="mb-2 font-bold text-foreground">{title}</h3>
      <ul className="divide-y divide-border">
        {items.map((item, index) => (
          <li key={index} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="break-words text-foreground">{item.name}</p>
              {(item.brand || item.partCode) && (
                <p className="break-words text-sm text-muted-foreground">
                  {[item.brand, item.partCode && t("código {code}", { code: item.partCode })].filter(Boolean).join(", ")}
                </p>
              )}
              {item.description && (
                <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{item.description}</p>
              )}
            </div>
            <div className="shrink-0 text-end tabular-nums">
              <p className="text-foreground">
                {item.unitPriceCents === null ? t("A pesquisar") : formatCurrency(lineTotal(item) / 100)}
              </p>
              {item.quantity > 1 && (
                <p className="text-sm text-muted-foreground">
                  {item.unitPriceCents === null
                    ? t("{count} unidades", { count: item.quantity })
                    : t("{quantity} x {price}", {
                        quantity: item.quantity,
                        price: formatCurrency(item.unitPriceCents / 100),
                      })}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
