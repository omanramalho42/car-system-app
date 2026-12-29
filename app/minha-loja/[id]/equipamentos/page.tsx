import { EquipmentManager } from "@/components/shops/equipment-manager"
import { requireMember } from "@/lib/shops/access"
import { listEquipment } from "@/lib/shops/business-queries"

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { shop, role } = await requireMember((await params).id)
  return <EquipmentManager shopId={shop.id} equipment={await listEquipment(shop.id)} canManage={role === "owner"} />
}
