import "server-only"
import { cache } from "react"
import { and, desc, eq, isNull, sql } from "drizzle-orm"
import { isUuid, publicName } from "@/lib/community/format"
import { getDb } from "@/lib/db"
import { serviceVisits, shopMembers, shopReviews, shops, user } from "@/lib/db/schema"

export const REVIEW_LIMIT = 50

/** Lida no topo e na seção de avaliações da mesma página. */
export const getShopRating = cache(async (shopId: string) => {
  const [row] = await getDb()
    .select({
      total: sql<number>`count(*)::int`,
      average: sql<number | null>`avg(${shopReviews.rating})::float8`,
      /** Quantas avaliações dão 5, 4, 3, 2 e 1 estrela, nesta ordem. */
      histogram: sql<number[]>`array[
        count(*) filter (where ${shopReviews.rating} = 5), count(*) filter (where ${shopReviews.rating} = 4),
        count(*) filter (where ${shopReviews.rating} = 3), count(*) filter (where ${shopReviews.rating} = 2),
        count(*) filter (where ${shopReviews.rating} = 1)
      ]::int[]`,
      priceAnswers: sql<number>`count(${shopReviews.priceAsAgreed})::int`,
      priceKept: sql<number>`(count(*) filter (where ${shopReviews.priceAsAgreed}))::int`,
    })
    .from(shopReviews)
    .where(and(eq(shopReviews.shopId, shopId), isNull(shopReviews.hiddenAt)))
  return row
})

/** Sem loja, devolve as avaliações mais recentes de todas as lojas no mapa. */
export async function listReviews({ shopId, page = 1 }: { shopId?: string; page?: number }) {
  const rows = await getDb()
    .select({
      id: shopReviews.id,
      rating: shopReviews.rating,
      body: shopReviews.body,
      priceAsAgreed: shopReviews.priceAsAgreed,
      reply: shopReviews.reply,
      createdAt: shopReviews.createdAt,
      edited: sql<boolean>`${shopReviews.updatedAt} > ${shopReviews.createdAt}`,
      service: serviceVisits.title,
      authorName: user.name,
      shopName: shops.name,
      shopSlug: shops.slug,
      shopCity: shops.city,
    })
    .from(shopReviews)
    .innerJoin(serviceVisits, eq(serviceVisits.id, shopReviews.visitId))
    .innerJoin(user, eq(user.id, shopReviews.authorId))
    .innerJoin(shops, eq(shops.id, shopReviews.shopId))
    .where(
      and(isNull(shopReviews.hiddenAt), shopId ? eq(shopReviews.shopId, shopId) : eq(shops.published, true))
    )
    .orderBy(desc(shopReviews.createdAt), desc(shopReviews.id))
    .limit(REVIEW_LIMIT + 1)
    .offset((page - 1) * REVIEW_LIMIT)
  return {
    reviews: rows
      .slice(0, REVIEW_LIMIT)
      .map(({ authorName, ...review }) => ({ ...review, author: publicName(authorName) })),
    hasMore: rows.length > REVIEW_LIMIT,
  }
}

export type Review = Awaited<ReturnType<typeof listReviews>>["reviews"][number]

/** Serviços concluídos que a pessoa ainda pode avaliar, ou cuja avaliação pode editar. */
export function listMyVisits(shopId: string, userId: string) {
  return getDb()
    .select({
      token: serviceVisits.claimToken,
      title: serviceVisits.title,
      completedAt: serviceVisits.completedAt,
      reviewed: sql<boolean>`${shopReviews.id} is not null`,
    })
    .from(serviceVisits)
    .leftJoin(shopReviews, eq(shopReviews.visitId, serviceVisits.id))
    .where(and(eq(serviceVisits.shopId, shopId), eq(serviceVisits.customerId, userId)))
    .orderBy(desc(serviceVisits.completedAt))
    .limit(5)
}

/** Visita do link de avaliação, com a avaliação já feita por esta pessoa, se houver. */
export async function getVisitByToken(token: string) {
  if (!isUuid(token)) return undefined
  const [row] = await getDb()
    .select({ visit: serviceVisits, review: shopReviews, shopName: shops.name, shopSlug: shops.slug, published: shops.published })
    .from(serviceVisits)
    .innerJoin(shops, eq(shops.id, serviceVisits.shopId))
    .leftJoin(shopReviews, eq(shopReviews.visitId, serviceVisits.id))
    .where(eq(serviceVisits.claimToken, token))
  return row
}

export async function isShopMember(shopId: string, userId: string) {
  return (
    (await getDb().$count(shopMembers, and(eq(shopMembers.shopId, shopId), eq(shopMembers.userId, userId)))) > 0
  )
}

/** Links enviados pela loja que ainda não viraram avaliação. */
export function listPendingVisits(shopId: string) {
  return getDb()
    .select({
      id: serviceVisits.id,
      token: serviceVisits.claimToken,
      title: serviceVisits.title,
      completedAt: serviceVisits.completedAt,
      claimed: sql<boolean>`${serviceVisits.customerId} is not null`,
    })
    .from(serviceVisits)
    .leftJoin(shopReviews, eq(shopReviews.visitId, serviceVisits.id))
    .where(and(eq(serviceVisits.shopId, shopId), isNull(shopReviews.id)))
    .orderBy(desc(serviceVisits.createdAt))
    .limit(50)
}

export type PendingVisit = Awaited<ReturnType<typeof listPendingVisits>>[number]

/** Serviço concluído a partir de um orçamento. Quem chama já conferiu o acesso ao orçamento. */
export async function getQuoteVisit(quoteId: string) {
  const [row] = await getDb()
    .select({
      token: serviceVisits.claimToken,
      completedAt: serviceVisits.completedAt,
      reviewed: sql<boolean>`${shopReviews.id} is not null`,
    })
    .from(serviceVisits)
    .leftJoin(shopReviews, eq(shopReviews.visitId, serviceVisits.id))
    .where(eq(serviceVisits.quoteId, quoteId))
  return row ?? null
}

export type QuoteVisit = NonNullable<Awaited<ReturnType<typeof getQuoteVisit>>>
