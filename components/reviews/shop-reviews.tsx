import Link from "next/link"
import { Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { formatDay } from "@/lib/community/format"
import { getI18n } from "@/lib/i18n/server"
import { getShopRating, listMyVisits, listReviews, REVIEW_LIMIT } from "@/lib/reviews/queries"
import { ReviewCard } from "./review-card"
import { RatingSummary } from "./stars"

/** Seção de avaliações na página pública da loja. */
export async function ShopReviews({ shopId }: { shopId: string }) {
  const [user, { t, locale, formatNumber }] = await Promise.all([getCurrentUser(), getI18n()])
  const [rating, { reviews, hasMore }, visits] = await Promise.all([
    getShopRating(shopId),
    listReviews({ shopId }),
    user ? listMyVisits(shopId, user.id) : [],
  ])

  return (
    <section id="avaliacoes" className="mt-12 scroll-mt-20">
      <h2 className="mb-4 text-xl font-bold text-foreground">{t("Avaliações")}</h2>

      {visits.length > 0 && (
        <ul className="mb-6 flex flex-col gap-3">
          {visits.map((visit) => (
            <li
              key={visit.token}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/50 bg-card p-4"
            >
              <p className="min-w-0 break-words text-sm text-foreground">
                {t("Você fez {service} aqui em {date}.", {
                  service: visit.title,
                  date: formatDay(visit.completedAt, locale),
                })}
              </p>
              <Button asChild size="sm" variant={visit.reviewed ? "secondary" : "default"}>
                <Link href={`/avaliar/${visit.token}`}>{visit.reviewed ? t("Editar avaliação") : t("Avaliar serviço")}</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {rating.average === null ? (
        <p className="text-muted-foreground">
          {t("Esta loja ainda não tem avaliações. Só quem fez um serviço aqui pode avaliar.")}
        </p>
      ) : (
        <>
          <div className="mb-6 grid gap-6 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <RatingSummary average={rating.average} total={rating.total} className="text-lg" />
              {rating.priceAnswers > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("Em {percent} dos serviços, o valor final foi o combinado.", {
                    percent: formatNumber(rating.priceKept / rating.priceAnswers, { style: "percent" }),
                  })}
                </p>
              )}
              <p className="text-sm text-muted-foreground">{t("Só quem fez um serviço aqui pode avaliar.")}</p>
            </div>
            <dl className="flex flex-col gap-1.5 text-sm">
              {rating.histogram.map((total, index) => (
                <div key={index} className="flex items-center gap-3">
                  <dt className="flex w-8 items-center gap-1 tabular-nums text-muted-foreground">
                    {5 - index}
                    <Star className="size-3" aria-hidden />
                  </dt>
                  <dd className="flex flex-1 items-center gap-3">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <span
                        className="block h-full rounded-full bg-accent"
                        style={{ width: `${(total / rating.total) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 text-end tabular-nums text-foreground">{total}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <ul className="flex flex-col gap-4">
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewCard review={review} />
              </li>
            ))}
          </ul>
          {hasMore && (
            <p className="mt-4 text-sm text-muted-foreground">
              {t("Mostrando as {limit} avaliações mais recentes.", { limit: REVIEW_LIMIT })}
            </p>
          )}
        </>
      )}
    </section>
  )
}
