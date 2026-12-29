"use server"

import { randomBytes } from "node:crypto"
import { and, eq, gt, isNull } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import type { z } from "zod"
import { getCurrentUser } from "@/lib/auth"
import { getDb } from "@/lib/db"
import {
  equipmentLogs,
  shopEquipment,
  shopInvites,
  shopMembers,
  shopTasks,
  shopVehicles,
  vehicleMeasurements,
} from "@/lib/db/schema"
import { msg } from "@/lib/i18n/translator"
import type { ActionResult } from "./actions"
import { getVehicle, hashToken } from "./business-queries"
import { getShopAccess } from "./queries"
import { isSpecialty } from "./specialties"
import {
  equipmentLogSchema,
  equipmentSchema,
  fieldErrors,
  measurementSchema,
  shopVehicleSchema,
  taskSchema,
  taskStatusSchema,
  type EquipmentInput,
  type EquipmentLogInput,
  type MeasurementInput,
  type ShopVehicleInput,
  type TaskInput,
} from "./validation"

type Failure = Extract<ActionResult, { ok: false }>

const fail = (error: string, fields?: Failure["fields"]): Failure => ({ ok: false, error, fields })
const NO_ACCESS = msg("Você não tem acesso a esta loja.")
const GONE = msg("Este registro não existe mais.")
const INVITE_DAYS = 7

const invalid = (error: z.ZodError) => fail(msg("Confira os campos destacados."), fieldErrors(error))

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && ((error as { code?: string }).code === "23505" || isUniqueViolation(error.cause))

/** Identifica quem chama. `ownerOnly` barra operadores. */
async function authorize(shopId: string, { ownerOnly = true } = {}) {
  const user = await getCurrentUser()
  const access = user && (await getShopAccess(shopId, user.id))
  if (!access || (ownerOnly && access.role !== "owner")) return null
  return { userId: user.id, operatorId: access.role === "operator" ? user.id : undefined }
}

const refresh = (shopId: string) => revalidatePath(`/minha-loja/${shopId}`, "layout")

/* Convites */

async function createInvite(values: Omit<typeof shopInvites.$inferInsert, "tokenHash" | "expiresAt">) {
  const token = randomBytes(24).toString("base64url")
  await getDb()
    .insert(shopInvites)
    .values({ ...values, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) })
  return { ok: true as const, path: `/convite/${token}` }
}

export async function inviteOperator(shopId: string, specialties: string[]): Promise<ActionResult<{ path: string }>> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  return createInvite({ shopId, kind: "operator", specialties: specialties.filter(isSpecialty) })
}

export async function inviteCustomer(shopId: string, vehicleId: string): Promise<ActionResult<{ path: string }>> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  const vehicle = await getVehicle(shopId, vehicleId)
  if (vehicle?.ownership !== "customer") return fail(GONE)
  if (vehicle.customerUserId) return fail(msg("Este veículo já está ligado à conta do cliente."))
  return createInvite({ shopId, kind: "customer", vehicleId })
}

export async function acceptInvite(token: string): Promise<ActionResult<{ path: string }>> {
  const user = await getCurrentUser()
  if (!user) return fail(msg("Sua sessão terminou. Entre de novo."))
  return getDb().transaction(async (tx) => {
    // Marcar como usado na mesma instrução impede que o link valha duas vezes.
    const [invite] = await tx
      .update(shopInvites)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(shopInvites.tokenHash, hashToken(token)),
          isNull(shopInvites.usedAt),
          gt(shopInvites.expiresAt, new Date())
        )
      )
      .returning()
    if (!invite) return fail(msg("Este convite já foi usado ou venceu. Peça um novo à loja."))

    if (invite.kind === "operator") {
      // Quem já é da equipe mantém o papel: um dono não vira operador ao abrir o próprio link.
      await tx
        .insert(shopMembers)
        .values({ shopId: invite.shopId, userId: user.id, role: "operator", specialties: invite.specialties })
        .onConflictDoNothing()
      return { ok: true as const, path: `/minha-loja/${invite.shopId}` }
    }
    const linked = await tx
      .update(shopVehicles)
      .set({ customerUserId: user.id })
      .where(and(eq(shopVehicles.id, invite.vehicleId!), isNull(shopVehicles.customerUserId)))
      .returning({ id: shopVehicles.id })
    if (linked.length === 0) return fail(msg("Este veículo já está ligado à conta do cliente."))
    return { ok: true as const, path: "/meus-veiculos" }
  })
}

/* Equipe */

export async function updateOperator(shopId: string, userId: string, specialties: string[]): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  await getDb()
    .update(shopMembers)
    .set({ specialties: specialties.filter(isSpecialty) })
    .where(and(eq(shopMembers.shopId, shopId), eq(shopMembers.userId, userId), eq(shopMembers.role, "operator")))
  refresh(shopId)
  return { ok: true }
}

export async function removeOperator(shopId: string, userId: string): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  await getDb().transaction(async (tx) => {
    const removed = await tx
      .delete(shopMembers)
      .where(and(eq(shopMembers.shopId, shopId), eq(shopMembers.userId, userId), eq(shopMembers.role, "operator")))
      .returning({ userId: shopMembers.userId })
    if (removed.length === 0) return
    // As tarefas concluídas guardam quem fez; as abertas voltam para a fila.
    for (const status of ["todo", "doing"] as const) {
      await tx
        .update(shopTasks)
        .set({ assigneeId: null, status: "todo" })
        .where(and(eq(shopTasks.shopId, shopId), eq(shopTasks.assigneeId, userId), eq(shopTasks.status, status)))
    }
  })
  refresh(shopId)
  return { ok: true }
}

/* Veículos */

export async function saveVehicle(
  shopId: string,
  vehicleId: string | null,
  input: ShopVehicleInput
): Promise<ActionResult<{ id: string }>> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  const parsed = shopVehicleSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error)
  try {
    const db = getDb()
    const [saved] = vehicleId
      ? await db
          .update(shopVehicles)
          // Um carro que passou a ser da empresa deixa de aparecer para o antigo dono.
          .set({ ...parsed.data, ...(parsed.data.ownership === "shop" && { customerUserId: null }) })
          .where(and(eq(shopVehicles.id, vehicleId), eq(shopVehicles.shopId, shopId)))
          .returning({ id: shopVehicles.id })
      : await db
          .insert(shopVehicles)
          .values({ ...parsed.data, shopId })
          .returning({ id: shopVehicles.id })
    if (!saved) return fail(GONE)
    refresh(shopId)
    return { ok: true, id: saved.id }
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
    const plate = msg("Já existe um veículo com esta placa.")
    return fail(plate, { plate })
  }
}

export async function deleteVehicle(shopId: string, vehicleId: string): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  await getDb()
    .delete(shopVehicles)
    .where(and(eq(shopVehicles.id, vehicleId), eq(shopVehicles.shopId, shopId)))
  refresh(shopId)
  return { ok: true }
}

export async function addMeasurement(
  shopId: string,
  vehicleId: string,
  input: MeasurementInput
): Promise<ActionResult> {
  const caller = await authorize(shopId, { ownerOnly: false })
  if (!caller) return fail(NO_ACCESS)
  if (!(await getVehicle(shopId, vehicleId, caller.operatorId))) return fail(GONE)
  const parsed = measurementSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error)
  await getDb()
    .insert(vehicleMeasurements)
    .values({ ...parsed.data, vehicleId, createdBy: caller.userId })
  refresh(shopId)
  return { ok: true }
}

/** O próprio cliente deixa de compartilhar a conta com a loja. */
export async function unlinkVehicle(vehicleId: string): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return fail(msg("Sua sessão terminou. Entre de novo."))
  await getDb()
    .update(shopVehicles)
    .set({ customerUserId: null })
    .where(and(eq(shopVehicles.id, vehicleId), eq(shopVehicles.customerUserId, user.id)))
  return { ok: true }
}

/* Tarefas */

export async function saveTask(shopId: string, taskId: string | null, input: TaskInput): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  const parsed = taskSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error)
  const { assigneeId, vehicleId } = parsed.data
  if (assigneeId && !(await getShopAccess(shopId, assigneeId))) {
    return fail(msg("Escolha alguém da equipe."), { assigneeId: msg("Escolha alguém da equipe.") })
  }
  if (vehicleId && !(await getVehicle(shopId, vehicleId))) return fail(GONE)
  const db = getDb()
  if (taskId) {
    await db
      .update(shopTasks)
      .set(parsed.data)
      .where(and(eq(shopTasks.id, taskId), eq(shopTasks.shopId, shopId)))
  } else {
    await db.insert(shopTasks).values({ ...parsed.data, shopId })
  }
  refresh(shopId)
  return { ok: true }
}

export async function setTaskStatus(shopId: string, taskId: string, input: string): Promise<ActionResult> {
  const caller = await authorize(shopId, { ownerOnly: false })
  const status = taskStatusSchema.safeParse(input)
  if (!caller || !status.success) return fail(NO_ACCESS)
  const updated = await getDb()
    .update(shopTasks)
    .set({ status: status.data, completedAt: status.data === "done" ? new Date() : null })
    .where(
      and(
        eq(shopTasks.id, taskId),
        eq(shopTasks.shopId, shopId),
        caller.operatorId ? eq(shopTasks.assigneeId, caller.operatorId) : undefined
      )
    )
    .returning({ id: shopTasks.id })
  if (updated.length === 0) return fail(GONE)
  refresh(shopId)
  return { ok: true }
}

export async function deleteTask(shopId: string, taskId: string): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  await getDb()
    .delete(shopTasks)
    .where(and(eq(shopTasks.id, taskId), eq(shopTasks.shopId, shopId)))
  refresh(shopId)
  return { ok: true }
}

/* Equipamentos */

export async function saveEquipment(
  shopId: string,
  equipmentId: string | null,
  input: EquipmentInput
): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  const parsed = equipmentSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error)
  const db = getDb()
  if (equipmentId) {
    await db
      .update(shopEquipment)
      .set(parsed.data)
      .where(and(eq(shopEquipment.id, equipmentId), eq(shopEquipment.shopId, shopId)))
  } else {
    await db.insert(shopEquipment).values({ ...parsed.data, shopId })
  }
  refresh(shopId)
  return { ok: true }
}

export async function addEquipmentLog(
  shopId: string,
  equipmentId: string,
  input: EquipmentLogInput
): Promise<ActionResult> {
  const caller = await authorize(shopId, { ownerOnly: false })
  if (!caller) return fail(NO_ACCESS)
  const parsed = equipmentLogSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error)
  const db = getDb()
  const equipment = await db.query.shopEquipment.findFirst({
    where: and(eq(shopEquipment.id, equipmentId), eq(shopEquipment.shopId, shopId)),
  })
  if (!equipment) return fail(GONE)
  await db.insert(equipmentLogs).values({ ...parsed.data, equipmentId, createdBy: caller.userId })
  refresh(shopId)
  return { ok: true }
}

export async function deleteEquipment(shopId: string, equipmentId: string): Promise<ActionResult> {
  if (!(await authorize(shopId))) return fail(NO_ACCESS)
  await getDb()
    .delete(shopEquipment)
    .where(and(eq(shopEquipment.id, equipmentId), eq(shopEquipment.shopId, shopId)))
  refresh(shopId)
  return { ok: true }
}
