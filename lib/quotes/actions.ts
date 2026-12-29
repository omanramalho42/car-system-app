"use server"

import { and, count, eq, inArray } from "drizzle-orm"
import { getCurrentUser } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { quoteItems, quotes, quoteTemplates } from "@/lib/db/schema"
import { msg } from "@/lib/i18n/translator"
import { getOwnedShop, getPublicShop } from "@/lib/shops/queries"
import { isExpired, todayInBrazil } from "./format"
import type { QuoteContent } from "./types"
import { pathErrors, quoteContentSchema, quoteRequestSchema, sendErrors, validUntilSchema, type QuoteRequestInput } from "./validation"

export type QuoteResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; fields?: Record<string, string> }

const fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields })
const INVALID = msg("Confira os campos destacados.")
const NO_ACCESS = msg("Você não tem acesso a esta loja.")
const SIGNED_OUT = msg("Sua sessão terminou. Entre de novo.")
const CHANGED = msg("Este orçamento mudou. Atualize a página para ver a versão atual.")

/** Impede que uma conta encha as oficinas de pedidos. */
const MAX_WAITING = 10
const MAX_TEMPLATES = 50

async function hasShopAccess(shopId: string) {
  const user = await getCurrentUser()
  return Boolean(user && (await getOwnedShop(shopId, user.id)))
}

export async function requestQuote(slug: string, input: QuoteRequestInput): Promise<QuoteResult<{ id: string }>> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = quoteRequestSchema.safeParse(input)
  if (!parsed.success) return fail(INVALID, pathErrors(parsed.error))
  const shop = await getPublicShop(slug)
  if (!shop) return fail(msg("Esta loja não está mais no mapa."))

  const db = getDb()
  const [waiting] = await db
    .select({ total: count() })
    .from(quotes)
    .where(and(eq(quotes.customerId, user.id), eq(quotes.status, "requested")))
  if (waiting.total >= MAX_WAITING) {
    return fail(msg("Você já tem 10 pedidos sem resposta. Cancele algum antes de pedir outro."))
  }
  const [quote] = await db
    .insert(quotes)
    .values({ ...parsed.data, shopId: shop.id, customerId: user.id })
    .returning({ id: quotes.id })
  return { ok: true, id: quote.id }
}

/** Guarda o rascunho ou envia ao cliente. Um orçamento já enviado só pode ser reenviado, nunca voltar a rascunho. */
export async function saveQuote(
  shopId: string,
  quoteId: string,
  input: { content: QuoteContent; validUntil: string },
  send: boolean
): Promise<QuoteResult> {
  if (!(await hasShopAccess(shopId))) return fail(NO_ACCESS)
  const content = quoteContentSchema.safeParse(input.content)
  if (!content.success) return fail(INVALID, pathErrors(content.error))
  const validUntil = validUntilSchema.safeParse(input.validUntil)
  if (!validUntil.success) return fail(INVALID, { validUntil: validUntil.error.issues[0].message })
  if (send) {
    const missing = sendErrors(content.data, validUntil.data, todayInBrazil())
    if (Object.keys(missing).length > 0) return fail(INVALID, missing)
  }

  const { items, ...data } = content.data
  const saved = await getDb().transaction(async (tx) => {
    // A condição de status decide a corrida com o cliente que aprova ou cancela neste mesmo instante.
    const updated = await tx
      .update(quotes)
      .set({
        ...data,
        validUntil: validUntil.data,
        ...(send && { status: "sent" as const, sentAt: new Date(), answeredAt: null, declineReason: null }),
      })
      .where(
        and(
          eq(quotes.id, quoteId),
          eq(quotes.shopId, shopId),
          inArray(quotes.status, send ? ["requested", "sent", "declined"] : ["requested"])
        )
      )
      .returning({ id: quotes.id })
    if (updated.length === 0) return false
    await tx.delete(quoteItems).where(eq(quoteItems.quoteId, quoteId))
    if (items.length > 0) {
      await tx.insert(quoteItems).values(items.map((item, position) => ({ ...item, quoteId, position })))
    }
    return true
  })
  return saved ? { ok: true } : fail(CHANGED)
}

/** `sentAt` é a versão que o cliente tinha na tela. */
export async function answerQuote(
  quoteId: string,
  sentAt: Date,
  answer: { approve: true } | { approve: false; reason: string }
): Promise<QuoteResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const db = getDb()
  const mine = and(eq(quotes.id, quoteId), eq(quotes.customerId, user.id))
  const quote = await db.query.quotes.findFirst({ where: mine, columns: { status: true, validUntil: true } })
  if (!quote) return fail(CHANGED)
  if (answer.approve && isExpired(quote)) {
    return fail(msg("Este orçamento venceu. Peça à oficina para enviar de novo."))
  }
  const updated = await db
    .update(quotes)
    .set({
      status: answer.approve ? "approved" : "declined",
      answeredAt: new Date(),
      declineReason: answer.approve ? null : String(answer.reason).trim().slice(0, 500) || null,
    })
    .where(and(mine, eq(quotes.status, "sent"), eq(quotes.sentAt, sentAt)))
    .returning({ id: quotes.id })
  return updated.length > 0 ? { ok: true } : fail(CHANGED)
}

export async function cancelQuote(quoteId: string): Promise<QuoteResult> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const updated = await getDb()
    .update(quotes)
    .set({ status: "cancelled" })
    .where(and(eq(quotes.id, quoteId), eq(quotes.customerId, user.id), eq(quotes.status, "requested")))
    .returning({ id: quotes.id })
  return updated.length > 0 ? { ok: true } : fail(CHANGED)
}

/** Um modelo com o mesmo nome é substituído. */
export async function saveQuoteTemplate(shopId: string, name: string, input: QuoteContent): Promise<QuoteResult> {
  if (!(await hasShopAccess(shopId))) return fail(NO_ACCESS)
  const cleanName = String(name).trim().slice(0, 80)
  if (!cleanName) return fail(msg("Dê um nome ao modelo."))
  const content = quoteContentSchema.safeParse(input)
  if (!content.success) return fail(INVALID, pathErrors(content.error))
  if (content.data.items.length === 0) return fail(msg("Adicione pelo menos um serviço ou peça."))

  const db = getDb()
  const existing = await db
    .select({ name: quoteTemplates.name })
    .from(quoteTemplates)
    .where(eq(quoteTemplates.shopId, shopId))
  if (existing.length >= MAX_TEMPLATES && !existing.some((template) => template.name === cleanName)) {
    return fail(msg("A loja já tem 50 modelos. Exclua algum antes de criar outro."))
  }
  await db
    .insert(quoteTemplates)
    .values({ shopId, name: cleanName, content: content.data })
    .onConflictDoUpdate({
      target: [quoteTemplates.shopId, quoteTemplates.name],
      set: { content: content.data, updatedAt: new Date() },
    })
  return { ok: true }
}

export async function deleteQuoteTemplate(shopId: string, templateId: string): Promise<QuoteResult> {
  if (!(await hasShopAccess(shopId))) return fail(NO_ACCESS)
  await getDb()
    .delete(quoteTemplates)
    .where(and(eq(quoteTemplates.id, templateId), eq(quoteTemplates.shopId, shopId)))
  return { ok: true }
}
