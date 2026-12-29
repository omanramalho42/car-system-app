import { ShopDataForm } from "@/components/shops/shop-data-form"
import { requireOwnedShop } from "@/lib/shops/access"

export default async function ShopDataPage({ params }: { params: Promise<{ id: string }> }) {
  return <ShopDataForm shop={await requireOwnedShop((await params).id)} />
}
