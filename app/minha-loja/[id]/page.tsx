import { CatalogManager } from "@/components/shops/catalog-manager"
import { requireOwnedShop } from "@/lib/shops/access"
import { mediaDriver } from "@/lib/shops/media"

export default async function CatalogPage({ params }: { params: Promise<{ id: string }> }) {
  const shop = await requireOwnedShop((await params).id)
  return <CatalogManager shop={shop} driver={mediaDriver()} />
}
