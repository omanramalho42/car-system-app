"use client"

import { useEffect, useRef, useState } from "react"
import { ExternalLink, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n"
import { partQuerySchema, type PartPrices as Prices } from "@/lib/parts/offers"
import type { DraftItem } from "./draft"

const SOURCES: Record<string, string> = { amazon: "Amazon", aliexpress: "AliExpress" }

type Search = { key: string; state: "loading" | "failed" } | { key: string; state: "done"; prices: Prices }

/** Busca só quando a oficina pede e nunca muda o valor sozinha. */
export function PartPrices({
  shopId,
  item,
  onUse,
}: {
  shopId: string
  item: DraftItem
  onUse: (priceCents: number) => void
}) {
  const { t, formatCurrency } = useI18n()
  const [search, setSearch] = useState<Search | null>(null)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const query = partQuerySchema.safeParse(item)
  if (!query.success) return null
  const key = JSON.stringify(query.data)
  // Um resultado de outra marca ou código não pode aparecer nesta peça.
  const current = search?.key === key ? search : null
  const money = (cents: number) => formatCurrency(cents / 100)

  async function run() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setSearch({ key, state: "loading" })
    try {
      const response = await fetch("/api/part-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId, ...query.data }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(String(response.status))
      setSearch({ key, state: "done", prices: (await response.json()) as Prices })
    } catch {
      if (!controller.signal.aborted) setSearch({ key, state: "failed" })
    }
  }

  const loading = current?.state === "loading"
  const prices = current?.state === "done" ? current.prices : null

  return (
    <div className="col-span-2 flex flex-col gap-3 sm:col-span-6">
      <Button type="button" variant="outline" size="sm" className="self-start" disabled={loading} onClick={run}>
        {loading ? <Spinner /> : <Search />}
        {t("Pesquisar preço na internet")}
      </Button>
      <div aria-live="polite" className="flex flex-col gap-2 text-sm text-muted-foreground empty:hidden">
        {loading && <p>{t("Pesquisando. Pode levar até um minuto.")}</p>}
        {current?.state === "failed" && <p>{t("A pesquisa de preços falhou. Tente de novo.")}</p>}
        {prices?.offers.length === 0 && (
          <p>
            {prices.partial
              ? t("Nenhum anúncio com este código, mas parte das lojas não respondeu.")
              : t("Nenhum anúncio com este código.")}
          </p>
        )}
        {prices && prices.offers.length > 0 && (
          <>
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {prices.offers.map((offer) => (
                <li key={offer.url} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                  <a
                    href={offer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 grow basis-full text-foreground underline-offset-4 hover:underline sm:basis-0"
                  >
                    <span className="line-clamp-2 break-words">{offer.title}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      {SOURCES[offer.source] ?? offer.source}
                      <ExternalLink className="size-3" aria-hidden />
                    </span>
                  </a>
                  <div className="grow tabular-nums sm:grow-0">
                    <p className="font-bold text-foreground">{money(offer.priceCents)}</p>
                    <p>
                      {offer.shippingCents === null
                        ? t("Frete não informado")
                        : offer.shippingCents === 0
                          ? t("Frete grátis")
                          : t("Frete {price}", { price: money(offer.shippingCents) })}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={t("Usar {price}", { price: money(offer.priceCents) })}
                    onClick={() => onUse(offer.priceCents)}
                  >
                    {t("Usar")}
                  </Button>
                </li>
              ))}
            </ul>
            <p>
              {t("Confira no anúncio se a peça serve no carro. O valor usado não inclui frete nem a sua margem.")}
              {prices.partial && ` ${t("Parte das lojas não respondeu.")}`}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
