"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { getCurrentUser } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { msg } from "@/lib/i18n/translator"
import { catalogItems, catalogMedia, shopMembers, shops, shopSpecialties } from "@/lib/db/schema"
import { inactiveMessage, lookupCompany, lookupMessages } from "./cnpj-lookup"
import { slugify } from "./format"
import { deleteMedia, isShopMediaUrl, mediaDriver } from "./media"
import { getOwnedShop } from "./queries"
import type { ShopTheme } from "./theme"
import {
  catalogItemSchema,
  fieldErrors,
  shopSchema,
  themeSchema,
  type CatalogItemInput,
  type FieldErrors,
  type ShopInput,
} from "./validation"

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string; fields?: FieldErrors }

const fail = (error: string, fields?: FieldErrors): { ok: false; error: string; fields?: FieldErrors } => ({
  ok: false,
  error,
  fields,
})
const INVALID = msg("Confira os campos destacados.")
const NO_ACCESS = msg("Você não tem acesso a esta loja.")
const SIGNED_OUT = msg("Sua sessão terminou. Entre de novo.")

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && ((error as { code?: string }).code === "23505" || isUniqueViolation(error.cause))

async function ownedShop(shopId: string) {
  const user = await getCurrentUser()
  return user ? getOwnedShop(shopId, user.id) : undefined
}

function revalidateShop(shop: { id: string; slug: string }) {
  revalidatePath(`/minha-loja/${shop.id}`, "layout")
  revalidatePath(`/lojas/${shop.slug}`)
}

export async function createShop(cnpj: string, input: ShopInput): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser()
  if (!user) return fail(SIGNED_OUT)
  const parsed = shopSchema.safeParse(input)
  if (!parsed.success) return fail(INVALID, fieldErrors(parsed.error))

  // A consulta é refeita no servidor: o que o navegador diz sobre o CNPJ não vale como prova.
  const lookup = await lookupCompany(cnpj)
  if (!lookup.ok) return fail(lookupMessages[lookup.reason])
  if (!lookup.company.active) return fail(inactiveMessage)
  const { company } = lookup
  const { specialties, ...data } = parsed.data

  try {
    const id = await getDb().transaction(async (tx) => {
      const [shop] = await tx
        .insert(shops)
        .values({
          ...data,
          // O sufixo separa lojas de mesmo nome na mesma cidade.
          slug: `${slugify(`${data.name} ${data.city}`)}-${crypto.randomUUID().slice(0, 4)}`,
          cnpj: company.cnpj,
          legalName: company.legalName,
          cnae: company.cnae,
          cnaeDescription: company.cnaeDescription,
          cnpjCheckedAt: new Date(),
        })
        .returning({ id: shops.id })
      await tx.insert(shopMembers).values({ shopId: shop.id, userId: user.id, role: "owner" })
      await tx.insert(shopSpecialties).values(specialties.map((specialty) => ({ shopId: shop.id, specialty })))
      return shop.id
    })
    return { ok: true, id }
  } catch (error) {
    if (isUniqueViolation(error)) return fail(msg("Este CNPJ já tem uma loja cadastrada."))
    throw error
  }
}

export async function updateShop(shopId: string, input: ShopInput): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  const parsed = shopSchema.safeParse(input)
  if (!parsed.success) return fail(INVALID, fieldErrors(parsed.error))
  const { specialties, ...data } = parsed.data

  await getDb().transaction(async (tx) => {
    await tx.update(shops).set(data).where(eq(shops.id, shop.id))
    await tx.delete(shopSpecialties).where(eq(shopSpecialties.shopId, shop.id))
    await tx.insert(shopSpecialties).values(specialties.map((specialty) => ({ shopId: shop.id, specialty })))
  })
  revalidateShop(shop)
  return { ok: true }
}

export async function updateShopTheme(shopId: string, input: ShopTheme): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  const parsed = themeSchema.safeParse(input)
  if (!parsed.success) return fail(INVALID, fieldErrors(parsed.error))
  const theme = parsed.data
  const urls = themeUrls(theme)
  if (!urls.every((url) => isShopMediaUrl(url, shop.id))) return fail(msg("Envie as imagens de novo."))
  await getDb().update(shops).set({ theme }).where(eq(shops.id, shop.id))
  await deleteMedia(themeUrls(shop.theme).filter((url) => !urls.includes(url)))
  revalidateShop(shop)
  return { ok: true }
}

const themeUrls = (theme: ShopTheme) =>
  [theme.logoUrl, theme.coverUrl, theme.backgroundUrl].filter((url): url is string => url !== null)

export async function setShopPublished(shopId: string, published: boolean): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  if (published && !shop.items.some((item) => item.active)) {
    return fail(msg("Cadastre pelo menos um serviço ou produto antes de publicar."))
  }
  await getDb().update(shops).set({ published }).where(eq(shops.id, shop.id))
  revalidateShop(shop)
  return { ok: true }
}

export async function saveCatalogItem(
  shopId: string,
  itemId: string | null,
  input: CatalogItemInput
): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  const parsed = catalogItemSchema.safeParse(input)
  if (!parsed.success) return fail(INVALID, fieldErrors(parsed.error))
  const { media, ...data } = parsed.data

  if (media.length === 0 && mediaDriver() !== "none") {
    return fail(INVALID, { media: msg("Envie pelo menos uma foto ou um vídeo.") })
  }
  if (!media.every((m) => isShopMediaUrl(m.url, shop.id))) return fail(INVALID, { media: msg("Envie os arquivos de novo.") })

  const current = itemId ? shop.items.find((item) => item.id === itemId) : undefined
  if (itemId && !current) return fail(msg("Este item não existe mais."))

  await getDb().transaction(async (tx) => {
    let id = current?.id
    if (id) {
      await tx.update(catalogItems).set(data).where(eq(catalogItems.id, id))
      await tx.delete(catalogMedia).where(eq(catalogMedia.itemId, id))
    } else {
      const [created] = await tx
        .insert(catalogItems)
        .values({ ...data, shopId: shop.id })
        .returning({ id: catalogItems.id })
      id = created.id
    }
    if (media.length > 0) {
      await tx.insert(catalogMedia).values(media.map((m, position) => ({ ...m, itemId: id, position })))
    }
  })

  const kept = new Set(media.map((m) => m.url))
  await deleteMedia((current?.media ?? []).map((m) => m.url).filter((url) => !kept.has(url)))
  revalidateShop(shop)
  return { ok: true }
}

export async function setCatalogItemActive(shopId: string, itemId: string, active: boolean): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  await getDb()
    .update(catalogItems)
    .set({ active })
    .where(and(eq(catalogItems.id, itemId), eq(catalogItems.shopId, shop.id)))
  revalidateShop(shop)
  return { ok: true }
}

export async function deleteCatalogItem(shopId: string, itemId: string): Promise<ActionResult> {
  const shop = await ownedShop(shopId)
  if (!shop) return fail(NO_ACCESS)
  const item = shop.items.find((i) => i.id === itemId)
  if (!item) return { ok: true }
  await getDb().delete(catalogItems).where(eq(catalogItems.id, item.id))
  await deleteMedia(item.media.map((m) => m.url))
  revalidateShop(shop)
  return { ok: true }
}
