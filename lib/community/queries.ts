import "server-only"
import { and, asc, count, desc, eq, gte, isNull, sql, type SQL } from "drizzle-orm"
import type { PgColumn, PgTable } from "drizzle-orm/pg-core"
import { getDb } from "@/lib/db"
import {
  communityComments,
  communityPosts,
  communityReactions,
  contentReports,
  moderators,
  shopMembers,
  shopReviews,
  shops,
  user,
} from "@/lib/db/schema"
import { isUuid, publicName, searchTerms } from "./format"

export const PAGE_SIZE = 20

export interface PostSearch {
  query?: string
  topic?: string
  sort?: "recent" | "popular"
  page?: number
}

/** Em subconsultas do select, o Drizzle escreve só "id", que o Postgres leria como o id da tabela interna. */
const postId = sql.raw('"community_posts"."id"')
const reactions = sql<number>`(select count(*)::int from community_reactions r where r.post_id = ${postId})`
const comments = sql<number>`(
  select count(*)::int from community_comments c where c.post_id = ${postId} and c.hidden_at is null
)`

const postColumns = {
  id: communityPosts.id,
  topic: communityPosts.topic,
  title: communityPosts.title,
  body: communityPosts.body,
  makeName: communityPosts.makeName,
  modelName: communityPosts.modelName,
  year: communityPosts.year,
  mileageKm: communityPosts.mileageKm,
  createdAt: communityPosts.createdAt,
  editedAt: communityPosts.editedAt,
  authorId: communityPosts.authorId,
  authorName: user.name,
  shopId: communityPosts.shopId,
  shopName: shops.name,
  shopSlug: shops.slug,
  reactions,
  comments,
}

/** O nome completo e o id de quem escreveu não saem do servidor. */
function toPublicPost<T extends { authorId: string; authorName: string }>({ authorId, authorName, ...post }: T, viewerId?: string) {
  return { ...post, author: publicName(authorName), mine: authorId === viewerId }
}

/** Uma loja fora do mapa não ganha link, porque a página dela não abre. */
const publishedShop = and(eq(shops.id, communityPosts.shopId), eq(shops.published, true))

export async function searchPosts({ query = "", topic, sort = "recent", page = 1 }: PostSearch) {
  const conditions: SQL[] = [isNull(communityPosts.hiddenAt)]
  if (topic) conditions.push(eq(communityPosts.topic, topic))
  for (const term of searchTerms(query)) {
    conditions.push(sql`unaccent(concat_ws(' ', ${communityPosts.title}, ${communityPosts.body}, ${communityPosts.makeName},
      ${communityPosts.modelName}, ${communityPosts.year}, ${shops.name})) ilike unaccent(${term})`)
  }
  const rows = await getDb()
    .select(postColumns)
    .from(communityPosts)
    .innerJoin(user, eq(user.id, communityPosts.authorId))
    .leftJoin(shops, publishedShop)
    .where(and(...conditions))
    .orderBy(...(sort === "popular" ? [desc(reactions)] : []), desc(communityPosts.createdAt), desc(communityPosts.id))
    // Uma linha a mais diz se existe próxima página.
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE)
  return { posts: rows.slice(0, PAGE_SIZE).map((row) => toPublicPost(row)), hasMore: rows.length > PAGE_SIZE }
}

export type PostSummary = Awaited<ReturnType<typeof searchPosts>>["posts"][number]

export async function getPost(id: string, viewerId?: string) {
  if (!isUuid(id)) return undefined
  const [row] = await getDb()
    .select(postColumns)
    .from(communityPosts)
    .innerJoin(user, eq(user.id, communityPosts.authorId))
    .leftJoin(shops, publishedShop)
    .where(and(eq(communityPosts.id, id), isNull(communityPosts.hiddenAt)))
  if (!row) return undefined
  const reacted = viewerId
    ? await getDb().$count(
        communityReactions,
        and(eq(communityReactions.postId, id), eq(communityReactions.userId, viewerId))
      )
    : 0
  return { ...toPublicPost(row, viewerId), reacted: reacted > 0 }
}

export type Post = NonNullable<Awaited<ReturnType<typeof getPost>>>

export async function listComments(id: string, viewerId?: string) {
  const rows = await getDb()
    .select({
      id: communityComments.id,
      body: communityComments.body,
      createdAt: communityComments.createdAt,
      authorId: communityComments.authorId,
      authorName: user.name,
      /** Verdadeiro quando quem responde é da loja citada no relato. */
      fromShop: sql<boolean>`${shopMembers.userId} is not null`,
    })
    .from(communityComments)
    .innerJoin(user, eq(user.id, communityComments.authorId))
    .innerJoin(communityPosts, eq(communityPosts.id, communityComments.postId))
    .leftJoin(
      shopMembers,
      and(eq(shopMembers.shopId, communityPosts.shopId), eq(shopMembers.userId, communityComments.authorId))
    )
    .where(and(eq(communityComments.postId, id), isNull(communityComments.hiddenAt)))
    .orderBy(asc(communityComments.createdAt))
    .limit(500)
  return rows.map((row) => toPublicPost(row, viewerId))
}

export type Comment = Awaited<ReturnType<typeof listComments>>[number]

/** Freio simples contra spam: quantos itens a pessoa criou nas últimas 24 horas. */
export async function createdToday(table: PgTable, author: PgColumn, createdAt: PgColumn, userId: string) {
  const [row] = await getDb()
    .select({ total: count() })
    .from(table)
    .where(and(eq(author, userId), gte(createdAt, sql`now() - interval '24 hours'`)))
  return row.total
}

export async function isModerator(userId: string) {
  return (await getDb().$count(moderators, eq(moderators.userId, userId))) > 0
}

/** Denúncias abertas, agrupadas pelo conteúdo, das mais denunciadas para as menos. */
export async function listOpenReports() {
  return getDb()
    .select({
      target: contentReports.target,
      targetId: contentReports.targetId,
      total: count(),
      reasons: sql<string[]>`array_agg(distinct ${contentReports.reason})`,
      text: sql<string>`coalesce(
        max(${communityPosts.title} || E'\n\n' || ${communityPosts.body}),
        max(${communityComments.body}),
        max(concat_ws(E'\n\n', ${shopReviews.body}, ${shopReviews.reply}))
      )`,
      href: sql<string | null>`coalesce(
        max('/comunidade/' || ${communityPosts.id}),
        max('/comunidade/' || ${communityComments.postId}),
        max('/lojas/' || ${shops.slug}) filter (where ${shops.published})
      )`,
    })
    .from(contentReports)
    .leftJoin(communityPosts, and(eq(contentReports.target, "post"), eq(communityPosts.id, contentReports.targetId)))
    .leftJoin(
      communityComments,
      and(eq(contentReports.target, "comment"), eq(communityComments.id, contentReports.targetId))
    )
    .leftJoin(shopReviews, and(eq(contentReports.target, "review"), eq(shopReviews.id, contentReports.targetId)))
    .leftJoin(shops, eq(shops.id, shopReviews.shopId))
    .where(
      and(
        isNull(contentReports.resolvedAt),
        // O autor pode ter apagado o conteúdo depois da denúncia.
        sql`coalesce(${communityPosts.id}, ${communityComments.id}, ${shopReviews.id}) is not null`
      )
    )
    .groupBy(contentReports.target, contentReports.targetId)
    .orderBy(desc(count()))
    .limit(100)
}

export type OpenReport = Awaited<ReturnType<typeof listOpenReports>>[number]

