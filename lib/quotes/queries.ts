import "server-only"
import { and, asc, count, desc, eq } from "drizzle-orm"
import { getDb } from "@/lib/db"
import { quoteItems, quotes, quoteTemplates } from "@/lib/db/schema"

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
const withItems = () => ({
  orderBy: [asc(quoteItems.position)],
  columns: { quoteId: false as const, position: false as const },
})

export function listCustomerQuotes(customerId: string) {
  return getDb().query.quotes.findMany({
    where: eq(quotes.customerId, customerId),
    orderBy: [desc(quotes.updatedAt)],
    // O título fica de fora: num pedido sem resposta, ele é rascunho da oficina.
    columns: {
      id: true,
      status: true,
      validUntil: true,
      vehicleMake: true,
      vehicleModel: true,
      vehicleYear: true,
      problem: true,
      createdAt: true,
    },
    with: { shop: { columns: { name: true } } },
  })
}

export async function getCustomerQuote(id: string, customerId: string) {
  if (!isId(id)) return undefined
  const quote = await getDb().query.quotes.findFirst({
    where: and(eq(quotes.id, id), eq(quotes.customerId, customerId)),
    with: {
      items: withItems(),
      shop: { columns: { name: true, slug: true, published: true, whatsapp: true, city: true, state: true } },
    },
  })
  if (!quote || quote.sentAt) return quote
  // Antes do envio, o que a oficina escreveu é rascunho e não pode chegar ao navegador do cliente.
  return { ...quote, title: "", plan: "", executionDays: null, warrantyDays: null, validUntil: null, items: [] }
}

export type CustomerQuote = NonNullable<Awaited<ReturnType<typeof getCustomerQuote>>>

/* As funções abaixo não conferem acesso: quem chama já passou por getOwnedShop. */

export function listShopQuotes(shopId: string) {
  return getDb().query.quotes.findMany({
    where: eq(quotes.shopId, shopId),
    orderBy: [asc(quotes.status), desc(quotes.updatedAt)],
    limit: 200,
    columns: {
      id: true,
      status: true,
      validUntil: true,
      vehicleMake: true,
      vehicleModel: true,
      vehicleYear: true,
      problem: true,
      createdAt: true,
    },
    with: { customer: { columns: { name: true } } },
  })
}

export async function getShopQuote(shopId: string, id: string) {
  if (!isId(id)) return undefined
  return getDb().query.quotes.findFirst({
    where: and(eq(quotes.id, id), eq(quotes.shopId, shopId)),
    with: { items: withItems(), customer: { columns: { name: true } } },
  })
}

export type ShopQuote = NonNullable<Awaited<ReturnType<typeof getShopQuote>>>

export async function countNewQuotes(shopId: string) {
  const [row] = await getDb()
    .select({ total: count() })
    .from(quotes)
    .where(and(eq(quotes.shopId, shopId), eq(quotes.status, "requested")))
  return row.total
}

export function listQuoteTemplates(shopId: string) {
  return getDb()
    .select({ id: quoteTemplates.id, name: quoteTemplates.name, content: quoteTemplates.content })
    .from(quoteTemplates)
    .where(eq(quoteTemplates.shopId, shopId))
    .orderBy(asc(quoteTemplates.name))
}

export type ShopQuoteTemplate = Awaited<ReturnType<typeof listQuoteTemplates>>[number]
