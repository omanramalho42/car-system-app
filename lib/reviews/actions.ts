"use server"

import { and, eq, isNull, or } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { getCurrentUser } from "@/lib/auth"
import { isUuid } from "@/lib/community/format"
import { createdToday } from "@/lib/community/queries"
import { getDb } from "@/lib/db"
import { quotes, serviceVisits, shopReviews } from "@/lib/db/schema"
import { getI18n } from "@/lib/i18n/server"
import { msg } from "@/lib/i18n/translator"
import type { ActionResult } from "@/lib/shops/actions"
import { getOwnedShop } from "@/lib/shops/queries"
import { specialtyOfService } from "@/lib/shops/specialties"
import { fieldErrors } from "@/lib/shops/validation"
import { getVisitByToken, isShopMember } from "./queries"
import { replySchema, reviewSchema, type ReviewInput } from "./validation"

const VISITS_PER_DAY = 200

const fail = (error: string) => ({ ok: false as const, error })
const SIGNED_OUT = msg("Sua sessão terminou. Entre de novo.")
const INVALID_LINK = msg("Este link de avaliação não vale mais.")
const NO_ACCESS = msg("Você não tem acesso a esta loja.")

function refresh(shopId: string, slug: string) {
  revalidatePath(`/lojas/${slug}`)
  revalidatePath(`/minha-loja/${shopId}`, "layout")
  revalidatePath("/comunidade", "layout")
}

/** Cria ou edita a avaliação de uma visita. O link sem dono fica com quem avaliar primeiro. */
export async function saveReview(token: string, input: ReviewInput): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: msg("Confira os campos destacados."), fields: fieldErrors(parsed.error) }
  }
  const found = await getVisitByToken(token)
  if (!found) return fail(INVALID_LINK)
  const { visit } = found
  if (await isShopMember(visit.shopId, user.id)) return fail(msg("Quem trabalha na loja não pode avaliá-la."))
  const { locale } = await getI18n()

  const saved = await getDb().transaction(async (tx) => {
    const claimed = await tx
      .update(serviceVisits)
      .set({ customerId: user.id })
      .where(
        and(
          eq(serviceVisits.id, visit.id),
          or(isNull(serviceVisits.customerId), eq(serviceVisits.customerId, user.id))
        )
      )
      .returning({ id: serviceVisits.id })
    if (claimed.length === 0) return false
    await tx
      .insert(shopReviews)
      .values({ ...parsed.data, visitId: visit.id, shopId: visit.shopId, authorId: user.id, locale })
      .onConflictDoUpdate({ target: shopReviews.visitId, set: { ...parsed.data, updatedAt: new Date() } })
    return true
  })
  if (!saved) return fail(msg("Este link já foi usado por outra conta."))
  refresh(visit.shopId, found.shopSlug)
  return { ok: true }
}

/** Registra um serviço concluído fora do app e devolve o segredo do link para o cliente avaliar. */
export async function createVisit(shopId: string, itemId: string): Promise<ActionResult<{ token: string }>> {
  const user = await getCurrentUser()
  const shop = user && (await getOwnedShop(shopId, user.id))
  if (!shop) return fail(NO_ACCESS)
  const item = shop.items.find((i) => i.id === itemId)
  if (!item) return fail(msg("Escolha um item do catálogo."))
  const total = await createdToday(serviceVisits, serviceVisits.shopId, serviceVisits.createdAt, shop.id)
  if (total >= VISITS_PER_DAY) return fail(msg("Você atingiu o limite de hoje. Tente de novo amanhã."))
  const [visit] = await getDb()
    .insert(serviceVisits)
    .values({ shopId: shop.id, specialty: item.specialty, serviceType: item.serviceType, title: item.name })
    .returning({ token: serviceVisits.claimToken })
  revalidatePath(`/minha-loja/${shop.id}`, "layout")
  return { ok: true, token: visit.token }
}

/**
 * Conclui o serviço de um orçamento aprovado e libera a avaliação. O cliente também pode concluir,
 * para que a loja não evite uma nota ruim deixando o serviço em aberto.
 */
export async function completeQuote(quoteId: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const quote = isUuid(quoteId)
    ? await getDb().query.quotes.findFirst({
        where: eq(quotes.id, quoteId),
        with: { items: true, shop: { columns: { slug: true } } },
      })
    : undefined
  if (!quote || (quote.customerId !== user.id && !(await getOwnedShop(quote.shopId, user.id)))) {
    return fail(msg("Você não tem acesso a este orçamento."))
  }
  if (quote.status !== "approved") return fail(msg("Só um orçamento aprovado pode ser concluído."))
  const serviceType = quote.items
    .filter((item) => item.kind === "service" && item.serviceType)
    .sort((a, b) => a.position - b.position)[0]?.serviceType
  // Se a loja e o cliente concluírem ao mesmo tempo, vale o primeiro.
  await getDb()
    .insert(serviceVisits)
    .values({
      shopId: quote.shopId,
      customerId: quote.customerId,
      quoteId: quote.id,
      specialty: serviceType ? specialtyOfService(serviceType) : null,
      serviceType: serviceType ?? null,
      title: quote.title,
    })
    .onConflictDoNothing({ target: serviceVisits.quoteId })
  revalidatePath(`/orcamentos/${quote.id}`)
  revalidatePath(`/minha-loja/${quote.shopId}`, "layout")
  revalidatePath(`/lojas/${quote.shop.slug}`)
  return { ok: true }
}

/** Texto vazio apaga a resposta. */
export async function replyToReview(shopId: string, reviewId: string, text: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  const shop = user && (await getOwnedShop(shopId, user.id))
  if (!shop || !isUuid(reviewId)) return fail(NO_ACCESS)
  const parsed = replySchema.safeParse(text)
  if (!parsed.success) return fail(parsed.error.issues[0].message)
  await getDb()
    .update(shopReviews)
    .set({ reply: parsed.data || null, repliedAt: parsed.data ? new Date() : null })
    .where(and(eq(shopReviews.id, reviewId), eq(shopReviews.shopId, shop.id)))
  refresh(shop.id, shop.slug)
  return { ok: true }
}
