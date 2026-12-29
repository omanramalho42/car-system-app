import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ReviewForm } from "@/components/reviews/review-form"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { formatDay } from "@/lib/community/format"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { getVisitByToken, isShopMember } from "@/lib/reviews/queries"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  // O endereço é um segredo do cliente: não deve ir para buscadores nem para outros sites.
  return { title: `${t("Avaliar serviço")} | AutoGest`, robots: { index: false }, referrer: "same-origin" }
}

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const { token } = await params
  const { t, locale } = await getI18n()
  const found = await getVisitByToken(token)
  if (!found) return <Notice text={t("Este link de avaliação não vale mais.")} />
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/avaliar/${encodeURIComponent(token)}`)
  const { visit, review } = found
  if (visit.customerId && visit.customerId !== user.id) {
    return <Notice text={t("Este link já foi usado por outra conta.")} />
  }
  if (await isShopMember(visit.shopId, user.id)) {
    return <Notice text={t("Quem trabalha na loja não pode avaliá-la.")} />
  }
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="break-words text-2xl font-bold text-foreground">
        {t("Como foi na {shop}?", { shop: found.shopName })}
      </h1>
      <p className="mb-6 mt-2 break-words text-muted-foreground">
        {visit.title}, {formatDay(visit.completedAt, locale)}
      </p>
      <ReviewForm
        token={token}
        initial={review && { rating: review.rating, body: review.body, priceAsAgreed: review.priceAsAgreed }}
        returnTo={found.published ? `/lojas/${found.shopSlug}#avaliacoes` : "/comunidade?aba=avaliacoes"}
      />
    </div>
  )
}

async function Notice({ text }: { text: string }) {
  const { t } = await getI18n()
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-xl font-bold text-foreground">{text}</h1>
      <Button asChild variant="secondary">
        <Link href="/comunidade">{t("Ver a comunidade")}</Link>
      </Button>
    </div>
  )
}
