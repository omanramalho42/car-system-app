"use server"

import { and, eq, isNull, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { getCurrentUser } from "@/lib/auth"
import { getDb } from "@/lib/db"
import {
  communityComments,
  communityPosts,
  communityReactions,
  contentReports,
  shopReviews,
  shops,
} from "@/lib/db/schema"
import { getI18n } from "@/lib/i18n/server"
import { msg } from "@/lib/i18n/translator"
import type { ActionResult } from "@/lib/shops/actions"
import { fieldErrors } from "@/lib/shops/validation"
import { isUuid } from "./format"
import { createdToday, isModerator } from "./queries"
import { commentSchema, postSchema, reportSchema, type PostInput, type ReportInput } from "./validation"

const POSTS_PER_DAY = 10
const COMMENTS_PER_DAY = 100
const REPORTS_PER_DAY = 30

const SIGNED_OUT = msg("Sua sessão terminou. Entre de novo.")
const INVALID = msg("Confira os campos destacados.")
const GONE = msg("Este conteúdo não existe mais.")
const TOO_MANY = msg("Você atingiu o limite de hoje. Tente de novo amanhã.")

const fail = (error: string) => ({ ok: false as const, error })
const refresh = () => revalidatePath("/comunidade", "layout")

export async function savePost(id: string | null, input: PostInput): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = postSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: INVALID, fields: fieldErrors(parsed.error) }
  const db = getDb()
  const { shopId } = parsed.data
  if (shopId && !(await db.$count(shops, and(eq(shops.id, shopId), eq(shops.published, true))))) {
    return { ok: false, error: INVALID, fields: { shopId: msg("Esta loja não está mais no mapa.") } }
  }

  if (id) {
    if (!isUuid(id)) return fail(GONE)
    const updated = await db
      .update(communityPosts)
      .set({ ...parsed.data, editedAt: new Date() })
      .where(and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id), isNull(communityPosts.hiddenAt)))
      .returning({ id: communityPosts.id })
    if (updated.length === 0) return fail(GONE)
    refresh()
    return { ok: true, id }
  }

  if ((await createdToday(communityPosts, communityPosts.authorId, communityPosts.createdAt, user.id)) >= POSTS_PER_DAY) {
    return fail(TOO_MANY)
  }
  const { locale } = await getI18n()
  const [post] = await db
    .insert(communityPosts)
    .values({ ...parsed.data, authorId: user.id, locale })
    .returning({ id: communityPosts.id })
  refresh()
  return { ok: true, id: post.id }
}

export async function deletePost(id: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  if (!isUuid(id)) return fail(GONE)
  await getDb()
    .delete(communityPosts)
    .where(and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id)))
  refresh()
  return { ok: true }
}

async function visiblePost(id: string) {
  if (!isUuid(id)) return undefined
  return getDb().query.communityPosts.findFirst({
    where: and(eq(communityPosts.id, id), isNull(communityPosts.hiddenAt)),
  })
}

export async function setReaction(postId: string, active: boolean): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const post = await visiblePost(postId)
  if (!post) return fail(GONE)
  if (post.authorId === user.id) return fail(msg("Você não pode marcar o próprio relato."))
  if (active) {
    await getDb().insert(communityReactions).values({ postId, userId: user.id }).onConflictDoNothing()
  } else {
    await getDb()
      .delete(communityReactions)
      .where(and(eq(communityReactions.postId, postId), eq(communityReactions.userId, user.id)))
  }
  refresh()
  return { ok: true }
}

export async function addComment(postId: string, body: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = commentSchema.safeParse(body)
  if (!parsed.success) return fail(parsed.error.issues[0].message)
  if (!(await visiblePost(postId))) return fail(GONE)
  const total = await createdToday(communityComments, communityComments.authorId, communityComments.createdAt, user.id)
  if (total >= COMMENTS_PER_DAY) return fail(TOO_MANY)
  const { locale } = await getI18n()
  await getDb().insert(communityComments).values({ postId, authorId: user.id, body: parsed.data, locale })
  refresh()
  return { ok: true }
}

export async function deleteComment(id: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  if (!isUuid(id)) return fail(GONE)
  await getDb()
    .delete(communityComments)
    .where(and(eq(communityComments.id, id), eq(communityComments.authorId, user.id)))
  refresh()
  return { ok: true }
}

/** Lojas publicadas para citar em um relato. */
export async function findShops(query: string) {
  const term = typeof query === "string" ? query.trim().slice(0, 80) : ""
  if (term.length < 2) return []
  const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`
  return getDb()
    .select({ id: shops.id, name: shops.name, city: shops.city, state: shops.state })
    .from(shops)
    .where(and(eq(shops.published, true), sql`unaccent(${shops.name}) ilike unaccent(${pattern})`))
    .orderBy(shops.name)
    .limit(8)
}

const targets = { post: communityPosts, comment: communityComments, review: shopReviews }

export async function reportContent(input: ReportInput): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = reportSchema.safeParse(input)
  if (!parsed.success) return fail(msg("Escolha um motivo."))
  const { target, targetId } = parsed.data
  const table = targets[target]
  if (!(await getDb().$count(table, eq(table.id, targetId)))) return fail(GONE)
  const total = await createdToday(contentReports, contentReports.reporterId, contentReports.createdAt, user.id)
  if (total >= REPORTS_PER_DAY) return fail(TOO_MANY)
  await getDb()
    .insert(contentReports)
    .values({ ...parsed.data, reporterId: user.id })
    .onConflictDoNothing()
  return { ok: true }
}

/** Encerra todas as denúncias de um conteúdo, escondendo-o ou mantendo-o no ar. */
export async function resolveReports(
  target: ReportInput["target"],
  targetId: string,
  hide: boolean
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user || !(await isModerator(user.id))) return fail(msg("Você não tem acesso à moderação."))
  const table = Object.hasOwn(targets, target) ? targets[target] : undefined
  if (!table || !isUuid(targetId)) return fail(GONE)
  await getDb().transaction(async (tx) => {
    await tx
      .update(table)
      .set({ hiddenAt: hide ? new Date() : null })
      .where(eq(table.id, targetId))
    await tx
      .update(contentReports)
      .set({ resolvedAt: new Date() })
      .where(and(eq(contentReports.target, target), eq(contentReports.targetId, targetId), isNull(contentReports.resolvedAt)))
  })
  refresh()
  revalidatePath("/lojas", "layout")
  return { ok: true }
}
