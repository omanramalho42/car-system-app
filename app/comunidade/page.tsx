import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight, PenLine, ShieldAlert } from "lucide-react"
import { CommunityFilters, type CommunityFilterValues } from "@/components/community/community-filters"
import { PostCard } from "@/components/community/post-card"
import { ReviewCard } from "@/components/reviews/review-card"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { isModerator, searchPosts } from "@/lib/community/queries"
import { isTopic } from "@/lib/community/topics"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { listReviews } from "@/lib/reviews/queries"
import { cn } from "@/lib/utils"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    title: `${t("Comunidade")} | AutoGest`,
    description: t("Relatos de donos sobre carros e oficinas, e avaliações de quem fez o serviço."),
  }
}

type Params = Record<string, string | string[] | undefined>

function readParams(params: Params) {
  const get = (key: string) => {
    const value = params[key]
    return (Array.isArray(value) ? value[0] : value) ?? ""
  }
  const page = Number.parseInt(get("pagina"), 10)
  const topic = get("assunto")
  const filters: CommunityFilterValues = {
    query: get("q").slice(0, 80),
    topic: isTopic(topic) ? topic : "",
    sort: get("ordem") === "populares" ? "popular" : "recent",
  }
  return { filters, reviews: get("aba") === "avaliacoes", page: page > 1 ? Math.min(page, 1000) : 1 }
}

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { t } = await getI18n()
  if (!isDatabaseConfigured()) return <ShopsUnavailable title={t("Comunidade ainda não configurada")} />
  const { filters, reviews: showReviews, page } = readParams(await searchParams)
  const user = await getCurrentUser()
  const [moderator, posts, reviews] = await Promise.all([
    user ? isModerator(user.id) : false,
    showReviews ? null : searchPosts({ ...filters, page }),
    showReviews ? listReviews({ page }) : null,
  ])

  const pageHref = (target: number) => {
    const params = new URLSearchParams()
    if (showReviews) params.set("aba", "avaliacoes")
    if (filters.query) params.set("q", filters.query)
    if (filters.topic) params.set("assunto", filters.topic)
    if (filters.sort === "popular") params.set("ordem", "populares")
    if (target > 1) params.set("pagina", String(target))
    return params.size ? `/comunidade?${params}` : "/comunidade"
  }

  const tabs = [
    { href: "/comunidade", label: t("Relatos"), active: !showReviews },
    { href: "/comunidade?aba=avaliacoes", label: t("Avaliações de lojas"), active: showReviews },
  ]
  const hasFilters = Boolean(filters.query || filters.topic)
  const hasMore = posts?.hasMore ?? reviews?.hasMore ?? false

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 lg:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t("Comunidade")}</h1>
          <p className="mt-2 max-w-prose text-muted-foreground">
            {t("Veja o que outros donos viveram com o carro e com as oficinas, e conte a sua experiência.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {moderator && (
            <Button asChild variant="outline">
              <Link href="/comunidade/moderacao">
                <ShieldAlert />
                {t("Moderação")}
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/comunidade/nova">
              <PenLine />
              {t("Escrever relato")}
            </Link>
          </Button>
        </div>
      </div>

      <nav aria-label={t("Seções da comunidade")} className="mb-5 mt-6 flex gap-6 border-b border-border">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-3 text-sm font-medium transition-colors",
              tab.active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {posts && (
        <>
          {/* A chave refaz o campo de busca quando a pessoa volta pelo histórico. */}
          <CommunityFilters key={filters.query} filters={filters} />
          {posts.posts.length === 0 ? (
            <div className="flex flex-col items-start gap-4 py-10">
              <p className="text-foreground">
                {hasFilters
                  ? t("Nenhum relato para esta busca. Se você passou por isso, conte o primeiro.")
                  : t("Ainda não há relatos. O seu pode ajudar quem tem o mesmo carro.")}
              </p>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/comunidade">{t("Limpar busca")}</Link>
                </Button>
              )}
            </div>
          ) : (
            <ul className="mt-5 flex flex-col gap-4">
              {posts.posts.map((post) => (
                <li key={post.id}>
                  <PostCard post={post} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {reviews && (
        <>
          <p className="mb-5 text-sm text-muted-foreground">
            {t("Cada avaliação aqui vem de um serviço registrado na loja.")}
          </p>
          {reviews.reviews.length === 0 ? (
            <p className="py-6 text-foreground">{t("Ainda não há avaliações de lojas.")}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {reviews.reviews.map((review) => (
                <li key={review.id}>
                  <ReviewCard review={review} showShop />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label={t("Páginas")} className="mt-8 flex justify-between gap-4">
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page - 1)}>
                <ChevronLeft className="rtl:rotate-180" />
                {t("Anterior")}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {hasMore && (
            <Button asChild variant="outline">
              <Link href={pageHref(page + 1)}>
                {t("Próxima")}
                <ChevronRight className="rtl:rotate-180" />
              </Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  )
}
