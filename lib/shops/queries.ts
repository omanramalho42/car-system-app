import "server-only"
import { cache } from "react"
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm"
import { getDb } from "@/lib/db"
import { catalogItems, catalogMedia, shopMembers, shops } from "@/lib/db/schema"
import { matchSpecialties } from "./specialties"

export interface ShopSearch {
  query?: string
  specialty?: string
  /** Ponto de referência para ordenar por distância e limitar pelo raio. */
  near?: { lat: number; lng: number; radiusKm: number }
}

const MAX_RESULTS = 100

/** Em subconsultas do select, o Drizzle escreve só "id", que o Postgres leria como o id da tabela interna. */
const shopId = sql.raw('"shops"."id"')

const distanceKm = (lat: number, lng: number) => sql<number>`(
  6371 * 2 * asin(least(1, sqrt(
    power(sin(radians(${shops.lat} - ${lat}) / 2), 2) +
    cos(radians(${lat})) * cos(radians(${shops.lat})) * power(sin(radians(${shops.lng} - ${lng}) / 2), 2)
  )))
)`

const contains = (column: SQL | typeof shops.name, pattern: string) =>
  sql`unaccent(${column}) ilike unaccent(${pattern})`

export async function searchShops({ query, specialty, near }: ShopSearch) {
  const db = getDb()
  const term = query?.trim()
  const pattern = term ? `%${term.replace(/[\\%_]/g, "\\$&")}%` : null
  const conditions: SQL[] = [eq(shops.published, true)]

  if (specialty) {
    conditions.push(sql`exists (
      select 1 from shop_specialties ss where ss.shop_id = ${shopId} and ss.specialty = ${specialty}
    )`)
  }

  const related = term ? matchSpecialties(term) : []
  const itemMatches = pattern
    ? sql`(unaccent(ci.name) ilike unaccent(${pattern}) or unaccent(ci.description) ilike unaccent(${pattern})
        or ci.specialty = any(${sql.param(related)}::text[]))`
    : specialty
      ? sql`ci.specialty = ${specialty}`
      : sql`true`

  if (term && pattern) {
    const options = [
      contains(shops.name, pattern),
      contains(sql`${shops.district} || ' ' || ${shops.city} || ' ' || ${shops.state}`, pattern),
      sql`exists (select 1 from catalog_items ci where ci.shop_id = ${shopId} and ci.active and ${itemMatches})`,
    ]
    if (related.length > 0) {
      options.push(sql`exists (
        select 1 from shop_specialties ss
        where ss.shop_id = ${shopId} and ss.specialty in ${related}
      )`)
    }
    conditions.push(sql`(${sql.join(options, sql` or `)})`)
  }

  const distance = near ? distanceKm(near.lat, near.lng) : sql<number | null>`null::float8`
  if (near) conditions.push(sql`${distance} <= ${near.radiusKm}`)

  return db
    .select({
      id: shops.id,
      slug: shops.slug,
      name: shops.name,
      district: shops.district,
      city: shops.city,
      state: shops.state,
      lat: shops.lat,
      lng: shops.lng,
      distanceKm: distance,
      rating: sql<number | null>`(
        select avg(sr.rating)::float8 from shop_reviews sr where sr.shop_id = ${shopId} and sr.hidden_at is null
      )`,
      reviewCount: sql<number>`(
        select count(*)::int from shop_reviews sr where sr.shop_id = ${shopId} and sr.hidden_at is null
      )`,
      specialties: sql<string[]>`array(
        select ss.specialty from shop_specialties ss where ss.shop_id = ${shopId} order by ss.specialty
      )`,
      /** Até três itens que respondem à busca, para o usuário comparar sem abrir cada loja. */
      items: sql<
        { id: string; name: string; priceType: "fixed" | "from" | "quote"; priceCents: number | null; image: string | null }[]
      >`coalesce((
        select json_agg(m) from (
          select ci.id, ci.name, ci.price_type as "priceType", ci.price_cents as "priceCents",
            (select cm.url from catalog_media cm where cm.item_id = ci.id and cm.kind = 'image'
              order by cm.position limit 1) as image
          from catalog_items ci
          where ci.shop_id = ${shopId} and ci.active and ${itemMatches}
          order by ci.name limit 3
        ) m
      ), '[]'::json)`,
    })
    .from(shops)
    .where(and(...conditions))
    .orderBy(near ? asc(distance) : asc(shops.name))
    .limit(MAX_RESULTS)
}

export type ShopResult = Awaited<ReturnType<typeof searchShops>>[number]

const withCatalog = () => ({
  specialties: true as const,
  items: {
    orderBy: [desc(catalogItems.createdAt)],
    with: { media: { orderBy: [asc(catalogMedia.position)] } },
  },
})

export function getPublicShop(slug: string) {
  return getDb().query.shops.findFirst({
    where: and(eq(shops.slug, slug), eq(shops.published, true)),
    with: withCatalog(),
  })
}

const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)

export interface ShopAccess {
  shop: typeof shops.$inferSelect
  role: "owner" | "operator"
}

/** Acesso de dono ou operador. Nulo para quem não é da equipe. */
export const getShopAccess = cache(async (shopId: string, userId: string): Promise<ShopAccess | null> => {
  if (!isUuid(shopId)) return null
  const member = await getDb().query.shopMembers.findFirst({
    where: and(eq(shopMembers.shopId, shopId), eq(shopMembers.userId, userId)),
    with: { shop: true },
  })
  return member ? { shop: member.shop, role: member.role } : null
})

/** Só devolve a loja para quem é dono dela. */
export async function getOwnedShop(shopId: string, userId: string) {
  const access = await getShopAccess(shopId, userId)
  if (access?.role !== "owner") return undefined
  return getDb().query.shops.findFirst({ where: eq(shops.id, shopId), with: withCatalog() })
}

export type ShopWithCatalog = NonNullable<Awaited<ReturnType<typeof getOwnedShop>>>
export type CatalogItem = ShopWithCatalog["items"][number]

/** Lojas em que a pessoa trabalha, como dona ou operadora. */
export function listMyShops(userId: string) {
  return getDb()
    .select({
      id: shops.id,
      name: shops.name,
      city: shops.city,
      state: shops.state,
      published: shops.published,
      role: shopMembers.role,
    })
    .from(shopMembers)
    .innerJoin(shops, eq(shops.id, shopMembers.shopId))
    .where(eq(shopMembers.userId, userId))
    .orderBy(asc(shops.name))
}
