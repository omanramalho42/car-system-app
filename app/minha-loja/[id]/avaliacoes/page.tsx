import { ShopReviewsTab } from "@/components/reviews/shop-reviews-tab"
import { listPendingVisits, listReviews } from "@/lib/reviews/queries"
import { requireOwnedShop } from "@/lib/shops/access"

export default async function ReviewsPage({ params }: { params: Promise<{ id: string }> }) {
  const shop = await requireOwnedShop((await params).id)
  const [{ reviews }, visits] = await Promise.all([listReviews({ shopId: shop.id }), listPendingVisits(shop.id)])
  return (
    <ShopReviewsTab
      shop={{ id: shop.id, name: shop.name }}
      items={shop.items.map(({ id, name }) => ({ id, name }))}
      reviews={reviews}
      visits={visits}
    />
  )
}
