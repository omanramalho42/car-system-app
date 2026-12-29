import { averageConsumption } from "@/lib/fuel"
import { manualKey } from "@/lib/manual/manager"
import { searchManual } from "@/lib/manual/search"
import { readManual } from "@/lib/manual/storage"
import { vehicleStore } from "@/lib/vehicle-store"
import type { z } from "zod/v4"
import type { actionSchemas, ActionName } from "./tools"

export type ActionInput<N extends ActionName = ActionName> = z.infer<(typeof actionSchemas)[N]>

export const findVehicle = (key: string) => vehicleStore.getSnapshot().find((v) => manualKey(v) === key)

const MAX_RECORDS = 60
const latest = <T,>(items: T[], date: (item: T) => string) =>
  [...items].sort((a, b) => date(b).localeCompare(date(a))).slice(0, MAX_RECORDS)

export function readRecords(key: string) {
  const v = findVehicle(key)
  if (!v) return null
  const sum = (items: { cost: number }[]) => Math.round(items.reduce((s, i) => s + i.cost, 0) * 100) / 100
  // Sem fotos: são grandes e não ajudam nesta resposta.
  return {
    consumoMedioKmPorLitro: averageConsumption(v.fuelRecords),
    totais: { abastecimentos: sum(v.fuelRecords), notas: sum(v.invoices), modificacoes: sum(v.modifications) },
    quantidades: { abastecimentos: v.fuelRecords.length, notas: v.invoices.length },
    abastecimentos: latest(v.fuelRecords, (r) => r.date),
    notas: latest(v.invoices, (r) => r.date),
    alertas: v.alerts,
    anotacoes: latest(v.notes, (n) => n.createdAt),
    modificacoes: latest(v.modifications, (m) => m.date),
  }
}

export interface ManualHit {
  page: number
  snippet: string
  text: string
}

/** null quando o manual do veículo não está guardado neste aparelho. */
export async function lookUpManual(key: string, query: string): Promise<{ title: string; hits: ManualHit[] } | null> {
  const manual = await readManual(key).catch(() => undefined)
  if (!manual) return null
  const hits = searchManual(manual.pages, query)
    .slice(0, 4)
    .map((m) => ({
      page: m.page,
      snippet: m.snippet.map((s) => s.text).join(""),
      text: manual.pages[m.page - 1].slice(0, 4000),
    }))
  return { title: manual.title, hits }
}

export function applyAction(name: ActionName, input: ActionInput) {
  const v = findVehicle(input.vehicle)
  if (!v) return false
  const id = [v.makeId, v.modelId, v.year] as const
  const { vehicle: _, ...data } = input
  if (name === "save_fuel") vehicleStore.addFuelRecord(...id, data as Omit<ActionInput<"save_fuel">, "vehicle">)
  else if (name === "save_expense") vehicleStore.addInvoice(...id, data as Omit<ActionInput<"save_expense">, "vehicle">)
  else if (name === "create_alert") vehicleStore.addAlert(...id, data as Omit<ActionInput<"create_alert">, "vehicle">)
  else vehicleStore.addNote(...id, data as Omit<ActionInput<"save_note">, "vehicle">)
  return true
}
