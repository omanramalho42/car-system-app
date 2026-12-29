import "server-only"
import { createHash } from "node:crypto"
import { and, asc, desc, eq, exists, isNull, gt, sql } from "drizzle-orm"
import { getDb } from "@/lib/db"
import {
  equipmentLogs,
  shopEquipment,
  shopInvites,
  shopMembers,
  shops,
  shopTasks,
  shopVehicles,
  user,
  vehicleMeasurements,
} from "@/lib/db/schema"

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

const newestFirst = [desc(vehicleMeasurements.measuredOn), desc(vehicleMeasurements.createdAt)]

export function listTeam(shopId: string) {
  return getDb()
    .select({
      userId: shopMembers.userId,
      name: user.name,
      email: user.email,
      role: shopMembers.role,
      specialties: shopMembers.specialties,
      openTasks: sql<number>`(
        select count(*)::int from ${shopTasks} st
        where st.shop_id = ${sql.raw('"shop_members"."shop_id"')}
          and st.assignee_id = ${sql.raw('"shop_members"."user_id"')} and st.status <> 'done'
      )`,
    })
    .from(shopMembers)
    .innerJoin(user, eq(user.id, shopMembers.userId))
    .where(eq(shopMembers.shopId, shopId))
    .orderBy(asc(shopMembers.role), asc(user.name))
}
export type TeamMember = Awaited<ReturnType<typeof listTeam>>[number]

export function listVehicles(shopId: string) {
  return getDb().query.shopVehicles.findMany({
    where: eq(shopVehicles.shopId, shopId),
    orderBy: [desc(shopVehicles.createdAt)],
  })
}
export type ShopVehicle = Awaited<ReturnType<typeof listVehicles>>[number]

/**
 * O operador só abre veículos de tarefas dadas a ele, e sem os contatos do cliente.
 * Sem `operatorId`, devolve tudo, para o dono.
 */
export async function getVehicle(shopId: string, vehicleId: string, operatorId?: string) {
  if (!/^[0-9a-f-]{36}$/i.test(vehicleId)) return undefined
  const db = getDb()
  const vehicle = await db.query.shopVehicles.findFirst({
    where: and(
      eq(shopVehicles.id, vehicleId),
      eq(shopVehicles.shopId, shopId),
      operatorId
        ? exists(
            db
              .select({ one: sql`1` })
              .from(shopTasks)
              .where(and(eq(shopTasks.vehicleId, vehicleId), eq(shopTasks.assigneeId, operatorId)))
          )
        : undefined
    ),
    with: {
      measurements: { orderBy: newestFirst, limit: 50 },
      tasks: { orderBy: [desc(shopTasks.createdAt)], with: { assignee: { columns: { name: true } } } },
    },
  })
  if (!vehicle) return undefined
  return operatorId
    ? { ...vehicle, customerPhone: null, tasks: vehicle.tasks.filter((task) => task.assigneeId === operatorId) }
    : vehicle
}
export type VehicleDetail = NonNullable<Awaited<ReturnType<typeof getVehicle>>>

export function listTasks(shopId: string, operatorId?: string) {
  return getDb().query.shopTasks.findMany({
    where: and(eq(shopTasks.shopId, shopId), operatorId ? eq(shopTasks.assigneeId, operatorId) : undefined),
    orderBy: [sql`${shopTasks.dueOn} asc nulls last`, desc(shopTasks.createdAt)],
    limit: 300,
    with: {
      assignee: { columns: { name: true } },
      vehicle: { columns: { id: true, make: true, model: true, year: true, plate: true } },
    },
  })
}
export type ShopTask = Awaited<ReturnType<typeof listTasks>>[number]

export function listEquipment(shopId: string) {
  return getDb().query.shopEquipment.findMany({
    where: eq(shopEquipment.shopId, shopId),
    orderBy: [asc(shopEquipment.name)],
    with: {
      logs: { orderBy: [desc(equipmentLogs.createdAt)], limit: 30, with: { author: { columns: { name: true } } } },
    },
  })
}
export type Equipment = Awaited<ReturnType<typeof listEquipment>>[number]

/** Convite ainda válido, para mostrar antes de aceitar. */
export function findInvite(token: string) {
  return getDb()
    .select({
      kind: shopInvites.kind,
      shopName: shops.name,
      vehicle: { make: shopVehicles.make, model: shopVehicles.model, year: shopVehicles.year },
    })
    .from(shopInvites)
    .innerJoin(shops, eq(shops.id, shopInvites.shopId))
    .leftJoin(shopVehicles, eq(shopVehicles.id, shopInvites.vehicleId))
    .where(
      and(eq(shopInvites.tokenHash, hashToken(token)), isNull(shopInvites.usedAt), gt(shopInvites.expiresAt, new Date()))
    )
    .then((rows) => rows[0])
}

/** O que o dono do carro vê: nada das anotações internas nem de tarefas em aberto. */
export async function listLinkedVehicles(userId: string) {
  const vehicles = await getDb().query.shopVehicles.findMany({
    where: eq(shopVehicles.customerUserId, userId),
    orderBy: [desc(shopVehicles.createdAt)],
    columns: { id: true, make: true, model: true, year: true, plate: true, mileage: true },
    with: {
      shop: { columns: { name: true, slug: true, published: true } },
      measurements: { orderBy: newestFirst, limit: 50, columns: { id: true, item: true, percent: true, measuredOn: true } },
      tasks: {
        where: eq(shopTasks.status, "done"),
        orderBy: [desc(shopTasks.completedAt)],
        limit: 10,
        columns: { id: true, title: true, completedAt: true },
      },
    },
  })
  return vehicles
}
export type LinkedVehicle = Awaited<ReturnType<typeof listLinkedVehicles>>[number]
