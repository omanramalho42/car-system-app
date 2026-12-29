import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ShopPanel } from "@/components/shops/shop-panel"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { listPendingVisits, listReviews } from "@/lib/reviews/queries"
import { mediaDriver } from "@/lib/shops/media"
import { getOwnedShop } from "@/lib/shops/queries"

export const metadata: Metadata = { title: "Minha loja | AutoGest" }

export default async function ShopPanelPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/minha-loja/${encodeURIComponent(id)}`)
  const shop = await getOwnedShop(id, user.id)
  if (!shop) notFound()
  const [{ reviews }, visits] = await Promise.all([listReviews({ shopId: shop.id }), listPendingVisits(shop.id)])
  return <ShopPanel shop={shop} driver={mediaDriver()} reviews={reviews} visits={visits} />
}
