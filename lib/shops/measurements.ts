import { msg } from "@/lib/i18n/translator"
import type { measurementItem } from "@/lib/db/schema"

export type MeasurementItem = (typeof measurementItem.enumValues)[number]

export const measurementLabels: Record<MeasurementItem, string> = {
  battery: msg("Bateria"),
  tires: msg("Pneus"),
  brakes: msg("Freios"),
  oil: msg("Óleo"),
}

/** Fica com a medição mais recente de cada item. A lista precisa vir da mais nova para a mais antiga. */
export function latestMeasurements<T extends { item: MeasurementItem }>(measurements: T[]) {
  const latest = new Map<MeasurementItem, T>()
  for (const measurement of measurements) if (!latest.has(measurement.item)) latest.set(measurement.item, measurement)
  return [...latest.values()]
}
