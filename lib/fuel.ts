import { activeTranslator } from "./i18n/active"
import type { FuelRecord } from "./vehicle-store"

/** Média em km/L. O primeiro abastecimento só marca o ponto de partida, então seus litros não contam. */
export function averageConsumption(records: FuelRecord[]) {
  const sorted = [...records].sort((a, b) => a.odometer - b.odometer)
  const distance = sorted.length < 2 ? 0 : sorted[sorted.length - 1].odometer - sorted[0].odometer
  const liters = sorted.slice(1).reduce((sum, r) => sum + r.liters, 0)
  return distance > 0 && liters > 0 ? distance / liters : null
}

export function formatConsumption(value: number | null) {
  const { t, formatNumber } = activeTranslator()
  return value === null
    ? t("Sem dados")
    : `${formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km/L`
}
