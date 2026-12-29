"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { BadgeCheck, CircleCheck, CircleX } from "lucide-react"
import { ReportButton } from "@/components/community/report-button"
import { formatDay } from "@/lib/community/format"
import { useI18n } from "@/lib/i18n"
import type { Review } from "@/lib/reviews/queries"
import { Stars } from "./stars"

export function ReviewCard({ review, showShop, children }: { review: Review; showShop?: boolean; children?: ReactNode }) {
  const { t, locale } = useI18n()
  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {showShop && (
            <h2 className="mb-1 break-words font-bold text-foreground">
              <Link href={`/lojas/${review.shopSlug}`} className="hover:underline">
                {review.shopName}
              </Link>
              <span className="font-normal text-muted-foreground"> {review.shopCity}</span>
            </h2>
          )}
          <Stars rating={review.rating} />
        </div>
        <ReportButton target="review" targetId={review.id} />
      </div>
      <p className="mt-3 whitespace-pre-line break-words text-foreground">{review.body}</p>
      {review.priceAsAgreed !== null && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          {review.priceAsAgreed ? <CircleCheck className="size-4 text-primary" /> : <CircleX className="size-4 text-destructive" />}
          {review.priceAsAgreed ? t("O valor final foi o combinado") : t("O valor final não foi o combinado")}
        </p>
      )}
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{review.author}</span>
        <span>{formatDay(review.createdAt, locale)}</span>
        {review.edited && <span>{t("editada")}</span>}
        <span className="flex min-w-0 items-center gap-1">
          <BadgeCheck className="size-4 shrink-0 text-primary" />
          <span className="break-words">{t("Fez: {service}", { service: review.service })}</span>
        </span>
      </p>
      {review.reply && (
        <div className="mt-4 rounded-lg bg-secondary p-4">
          <p className="text-sm font-medium text-foreground">{t("Resposta da loja")}</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{review.reply}</p>
        </div>
      )}
      {children}
    </article>
  )
}
