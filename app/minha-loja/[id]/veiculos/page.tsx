import { VehiclesManager } from "@/components/shops/vehicles-manager"
import { requireOwner } from "@/lib/shops/access"
import { listVehicles } from "@/lib/shops/business-queries"

export default async function VehiclesPage({ params }: { params: Promise<{ id: string }> }) {
  const { shop } = await requireOwner((await params).id)
  return <VehiclesManager shopId={shop.id} vehicles={await listVehicles(shop.id)} />
}
