import { notFound } from "next/navigation"
import { VehicleRecord } from "@/components/shops/vehicle-record"
import { requireMember } from "@/lib/shops/access"
import { getVehicle } from "@/lib/shops/business-queries"

export default async function VehiclePage({ params }: { params: Promise<{ id: string; vehicleId: string }> }) {
  const { id, vehicleId } = await params
  const { shop, role, operatorId } = await requireMember(id)
  const vehicle = await getVehicle(shop.id, vehicleId, operatorId)
  if (!vehicle) notFound()
  return <VehicleRecord shopId={shop.id} shopName={shop.name} vehicle={vehicle} role={role} />
}
