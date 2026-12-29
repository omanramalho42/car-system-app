import { TaskBoard } from "@/components/shops/task-board"
import { requireMember } from "@/lib/shops/access"
import { listTasks, listTeam, listVehicles } from "@/lib/shops/business-queries"

export default async function TasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { shop, operatorId } = await requireMember((await params).id)
  if (operatorId) return <TaskBoard shopId={shop.id} tasks={await listTasks(shop.id, operatorId)} manage={null} />
  const [tasks, team, vehicles] = await Promise.all([listTasks(shop.id), listTeam(shop.id), listVehicles(shop.id)])
  return <TaskBoard shopId={shop.id} tasks={tasks} manage={{ team, vehicles }} />
}
