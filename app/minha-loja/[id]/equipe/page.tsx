import { TeamManager } from "@/components/shops/team-manager"
import { requireOwnedShop } from "@/lib/shops/access"
import { listTeam } from "@/lib/shops/business-queries"

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const shop = await requireOwnedShop((await params).id)
  return (
    <TeamManager shopId={shop.id} team={await listTeam(shop.id)} specialties={shop.specialties.map((s) => s.specialty)} />
  )
}
