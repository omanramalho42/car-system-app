import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ShopPanel } from "@/components/shops/shop-panel"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { countNewQuotes } from "@/lib/quotes/queries"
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
  const [newQuotes, { reviews }, visits] = await Promise.all([
    countNewQuotes(shop.id),
    listReviews({ shopId: shop.id }),
    listPendingVisits(shop.id),
  ])
  return (
    <ShopPanel shop={shop} driver={mediaDriver()} newQuotes={newQuotes} reviews={reviews} visits={visits} />
  )
}
