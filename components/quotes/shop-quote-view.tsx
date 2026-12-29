"use client"

import Link from "next/link"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import { formatInstant } from "@/lib/quotes/format"
import type { ShopQuote, ShopQuoteTemplate } from "@/lib/quotes/queries"
import type { QuoteVisit } from "@/lib/reviews/queries"
import { QuoteCompletion } from "./quote-completion"
import { QuoteDocument } from "./quote-document"
import { QuoteEditor } from "./quote-editor"
import { QuoteStatus } from "./quote-status"
import { RequestSummary } from "./request-summary"

export function ShopQuoteView({
  shop,
  quote,
  visit,
  templates,
  partPrices,
}: {
  shop: { id: string; name: string; specialties: string[] }
  quote: ShopQuote
  visit: QuoteVisit | null
  templates: ShopQuoteTemplate[]
  /** Pesquisa de preço de peças ligada neste ambiente. */
  partPrices: boolean
}) {
  const { t, locale } = useI18n()
  const editable = quote.status === "requested" || quote.status === "sent" || quote.status === "declined"

  function openWhatsApp() {
    const link = `${window.location.origin}/orcamentos/${quote.id}`
    const text =
      quote.status === "sent"
        ? t("Olá, {name}! O orçamento da {shop} está pronto: {link}", { name: quote.customer.name, shop: shop.name, link })
        : t("Olá, {name}! Aqui é da {shop}, sobre o seu pedido de orçamento.", { name: quote.customer.name, shop: shop.name })
    window.open(`https://wa.me/55${quote.customerPhone}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer")
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="-ms-3 self-start">
        <Link href={`/minha-loja/${shop.id}/orcamentos`}>
          <ArrowLeft className="rtl:rotate-180" />
          {t("Orçamentos")}
        </Link>
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="min-w-0 break-words text-2xl font-bold text-foreground">
          {t("Pedido de {name}", { name: quote.customer.name })}
        </h1>
        <QuoteStatus quote={quote} viewer="shop" />
      </div>
      <RequestSummary quote={quote} />
      {quote.status === "declined" && (
        <p className="break-words text-foreground">
          {quote.declineReason
            ? t("O cliente recusou: {reason}", { reason: quote.declineReason })
            : t("O cliente recusou sem dizer o motivo. Você pode ajustar e enviar outra versão.")}
        </p>
      )}
      {quote.status === "approved" && quote.answeredAt && (
        <p className="text-foreground">
          {t("Aprovado em {date}. O orçamento não pode mais mudar.", { date: formatInstant(quote.answeredAt, locale) })}
        </p>
      )}
      {quote.status === "approved" && <QuoteCompletion quoteId={quote.id} visit={visit} viewer="shop" />}
      {quote.customerPhone && quote.status !== "cancelled" && (
        <Button variant="outline" className="self-start" onClick={openWhatsApp}>
          <MessageCircle />
          {quote.status === "sent" ? t("Avisar no WhatsApp") : t("Falar com o cliente")}
        </Button>
      )}
      {editable && (
        <QuoteEditor shopId={shop.id} shopSpecialties={shop.specialties} quote={quote} templates={templates} partPrices={partPrices} />
      )}
      {quote.status === "approved" && <QuoteDocument quote={quote} />}
    </div>
  )
}
