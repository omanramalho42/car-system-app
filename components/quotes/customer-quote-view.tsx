"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/lib/i18n"
import { answerQuote, cancelQuote, type QuoteResult } from "@/lib/quotes/actions"
import { formatInstant, isExpired, quoteTotals } from "@/lib/quotes/format"
import type { CustomerQuote } from "@/lib/quotes/queries"
import type { QuoteVisit } from "@/lib/reviews/queries"
import { QuoteCompletion } from "./quote-completion"
import { QuoteDocument } from "./quote-document"
import { QuoteStatus } from "./quote-status"
import { RequestSummary } from "./request-summary"

export function CustomerQuoteView({ quote, visit }: { quote: CustomerQuote; visit: QuoteVisit | null }) {
  const { t, formatCurrency, locale } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [asking, setAsking] = useState<"approve" | "decline" | "cancel" | null>(null)
  const [reason, setReason] = useState("")
  const expired = isExpired(quote)
  const { shop, sentAt } = quote

  function run(action: () => Promise<QuoteResult>, success: string) {
    startTransition(async () => {
      try {
        const result = await action()
        if (result.ok) toast.success(success)
        else toast.error(t(result.error))
        router.refresh()
      } catch {
        toast.error(t("Não foi possível enviar. Confira sua conexão e tente de novo."))
      }
    })
  }

  function confirm() {
    if (asking === "cancel") run(() => cancelQuote(quote.id), t("Pedido cancelado."))
    else if (asking === "approve" && sentAt)
      run(() => answerQuote(quote.id, sentAt, { approve: true }), t("Orçamento aprovado. A oficina já pode ver."))
    else if (asking === "decline" && sentAt)
      run(() => answerQuote(quote.id, sentAt, { approve: false, reason }), t("Resposta enviada à oficina."))
  }

  const dialog = {
    approve: {
      title: t("Aprovar este orçamento?"),
      text: t("A oficina recebe seu ok para {total}. O pagamento é combinado direto com ela.", {
        total: formatCurrency(quoteTotals(quote.items).total / 100),
      }),
      action: t("Aprovar"),
    },
    decline: {
      title: t("Recusar este orçamento?"),
      text: t("Se quiser, diga o motivo. A oficina pode ajustar e enviar outro."),
      action: t("Recusar"),
    },
    cancel: {
      title: t("Cancelar este pedido?"),
      text: t("A oficina não vai mais poder responder. Você pode pedir outro quando quiser."),
      action: t("Cancelar pedido"),
    },
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="-ms-3 self-start">
        <Link href="/orcamentos">
          <ArrowLeft className="rtl:rotate-180" />
          {t("Meus orçamentos")}
        </Link>
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-foreground">
            {t("Orçamento de {shop}", { shop: shop.name })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {shop.published ? (
              <Link href={`/lojas/${shop.slug}`} className="underline underline-offset-4 hover:text-foreground">
                {t("Ver a loja")}
              </Link>
            ) : (
              `${shop.city} - ${shop.state}`
            )}
          </p>
        </div>
        <QuoteStatus quote={quote} viewer="customer" />
      </div>

      {quote.status === "requested" && (
        <p className="text-foreground">{t("A oficina recebeu seu pedido. O orçamento aparece aqui quando ela enviar.")}</p>
      )}
      {quote.status === "approved" && !visit && quote.answeredAt && (
        <p className="text-foreground">
          {t("Você aprovou em {date}. Combine com a oficina o dia de levar o carro.", {
            date: formatInstant(quote.answeredAt, locale),
          })}
        </p>
      )}
      {quote.status === "approved" && <QuoteCompletion quoteId={quote.id} visit={visit} viewer="customer" />}
      {expired && (
        <p className="text-foreground">{t("A validade passou. Peça à oficina para enviar de novo, com o valor atual.")}</p>
      )}

      {sentAt && <QuoteDocument quote={quote} />}

      <div className="flex flex-wrap gap-3">
        {quote.status === "sent" && (
          <>
            <Button size="lg" disabled={pending || expired} onClick={() => setAsking("approve")}>
              {t("Aprovar orçamento")}
            </Button>
            <Button size="lg" variant="secondary" disabled={pending} onClick={() => setAsking("decline")}>
              {t("Recusar")}
            </Button>
          </>
        )}
        {shop.whatsapp && quote.status !== "cancelled" && (
          <Button asChild size="lg" variant="outline">
            <a href={`https://wa.me/55${shop.whatsapp}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle />
              {t("Falar com a oficina")}
            </a>
          </Button>
        )}
        {quote.status === "requested" && (
          <Button size="lg" variant="ghost" disabled={pending} onClick={() => setAsking("cancel")}>
            {t("Cancelar pedido")}
          </Button>
        )}
      </div>

      <RequestSummary quote={quote} />

      <AlertDialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
        {asking && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{dialog[asking].title}</AlertDialogTitle>
              <AlertDialogDescription>{dialog[asking].text}</AlertDialogDescription>
            </AlertDialogHeader>
            {asking === "decline" && (
              <Textarea
                aria-label={t("Motivo (opcional)")}
                placeholder={t("Motivo (opcional)")}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>{t("Voltar")}</AlertDialogCancel>
              <AlertDialogAction onClick={confirm}>{dialog[asking].action}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  )
}
