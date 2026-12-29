"use client"

import { formatDate } from "@/lib/dates"
import { estimateHealth, healthItems } from "@/lib/health"
import { useI18n } from "@/lib/i18n"
import type { HealthItem } from "@/lib/vehicle-store"
import { HealthBar } from "./health-bar"

export interface Measurement {
  id: string
  item: HealthItem
  percent: number
  measuredOn: string
}

/** Saúde estimada hoje de cada item medido pela loja, da medição mais nova para a mais antiga. */
export function VehicleHealthSummary({ measurements }: { measurements: Measurement[] }) {
  const { t } = useI18n()
  // Em duas medições do mesmo dia vale a última registrada, e a estimativa lê da mais antiga para a mais nova.
  const readings = measurements.map(({ measuredOn, ...m }) => ({ ...m, date: measuredOn })).reverse()
  return (Object.keys(healthItems) as HealthItem[]).map((item) => {
    const estimate = estimateHealth(readings, item)
    return (
      estimate && (
        <HealthBar
          key={item}
          label={t(healthItems[item].label)}
          percent={estimate.percent}
          note={t("Estimativa de hoje. A loja mediu {percent}% em {date}.", {
            percent: estimate.measured.percent,
            date: formatDate(estimate.measured.date),
          })}
        />
      )
    )
  })
}
