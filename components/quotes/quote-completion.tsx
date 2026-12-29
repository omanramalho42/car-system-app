"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { CircleCheck, Star } from "lucide-react"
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
import { formatDay } from "@/lib/community/format"
import { useI18n } from "@/lib/i18n"
import { completeQuote } from "@/lib/reviews/actions"
import type { QuoteVisit } from "@/lib/reviews/queries"

/** Num orçamento aprovado: concluir o serviço e, depois disso, avaliar. */
export function QuoteCompletion({
  quoteId,
  visit,
  viewer,
}: {
  quoteId: string
  visit: QuoteVisit | null
  viewer: "customer" | "shop"
}) {
  const { t, locale } = useI18n()
  const [pending, startTransition] = useTransition()
  const [asking, setAsking] = useState(false)

  function complete() {
    startTransition(async () => {
      try {
        const result = await completeQuote(quoteId)
        if (result.ok) toast.success(t("Serviço concluído."))
        else toast.error(t(result.error))
      } catch {
        toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
      }
    })
  }

  if (visit) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <p className="flex items-center gap-2 text-foreground">
          <CircleCheck className="size-5 shrink-0 text-primary" />
          {t("Serviço concluído em {date}.", { date: formatDay(visit.completedAt, locale) })}
        </p>
        {viewer === "customer" ? (
          <Button asChild variant={visit.reviewed ? "secondary" : "default"}>
            <Link href={`/avaliar/${visit.token}`}>
              <Star />
              {visit.reviewed ? t("Editar avaliação") : t("Avaliar serviço")}
            </Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            {visit.reviewed ? t("O cliente já avaliou.") : t("O cliente já pode avaliar.")}
          </p>
        )}
      </div>
    )
  }

  return (
    <>
      <Button className="self-start" disabled={pending} onClick={() => setAsking(true)}>
        <CircleCheck />
        {viewer === "customer" ? t("O serviço foi feito") : t("Concluir serviço")}
      </Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("O serviço terminou?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {viewer === "customer"
                ? t("Confirme só depois de receber o carro. Em seguida, você pode avaliar a loja.")
                : t("Confirme só depois de entregar o carro. O cliente passa a poder avaliar a loja.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Voltar")}</AlertDialogCancel>
            <AlertDialogAction onClick={complete}>{t("Concluir")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
