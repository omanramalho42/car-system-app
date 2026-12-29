import "server-only"
import { notFound, redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getOwnedShop, getShopAccess } from "./queries"

/**
 * Cada página do painel confere o acesso por conta própria: o layout não é refeito ao navegar,
 * então não serve de barreira.
 */
export async function requireMember(shopId: string) {
  // Sem banco, /minha-loja mostra o aviso de configuração.
  if (!isDatabaseConfigured()) redirect("/minha-loja")
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/minha-loja/${encodeURIComponent(shopId)}`)
  const access = await getShopAccess(shopId, user.id)
  if (!access) notFound()
  return { ...access, userId: user.id, operatorId: access.role === "operator" ? user.id : undefined }
}

/** Operadores que abrem uma página do dono voltam para as próprias tarefas. */
export async function requireOwner(shopId: string) {
  const access = await requireMember(shopId)
  if (access.role !== "owner") redirect(`/minha-loja/${shopId}/tarefas`)
  return access
}

/** Loja com catálogo e especialidades, só para o dono. */
export async function requireOwnedShop(shopId: string) {
  const { userId } = await requireOwner(shopId)
  return (await getOwnedShop(shopId, userId)) ?? notFound()
}
