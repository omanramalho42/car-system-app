import { msg } from "@/lib/i18n/translator"
import { parseLocalDate } from "./dates"
import type { HealthItem, HealthReading } from "./vehicle-store"

/**
 * Vida útil típica, em meses, usada enquanto só existe uma medição. São valores de referência:
 * a partir da segunda medição, o ritmo passa a ser o do próprio carro.
 */
export const healthItems: Record<HealthItem, { label: string; part: string; lifeMonths: number }> = {
  battery: { label: msg("Bateria"), part: "battery", lifeMonths: 48 },
  tires: { label: msg("Pneus"), part: "tires", lifeMonths: 48 },
  brakes: { label: msg("Pastilhas de freio"), part: "brakes", lifeMonths: 36 },
  oil: { label: msg("Óleo do motor"), part: "engine", lifeMonths: 12 },
}

const MONTH = (365.25 / 12) * 24 * 60 * 60 * 1000

export interface HealthEstimate {
  percent: number
  measured: HealthReading
  /** Pontos percentuais perdidos por mês. */
  monthlyLoss: number
  /** O ritmo vem de duas medições deste carro, e não da vida útil típica. */
  observed: boolean
}

export function estimateHealth(readings: HealthReading[], item: HealthItem, now = new Date()): HealthEstimate | null {
  const sorted = readings.filter((r) => r.item === item).sort((a, b) => a.date.localeCompare(b.date))
  const measured = sorted[sorted.length - 1]
  if (!measured) return null
  const previous = sorted[sorted.length - 2]
  const months = (from: Date, to: Date) => (to.getTime() - from.getTime()) / MONTH

  let monthlyLoss = 100 / healthItems[item].lifeMonths
  let observed = false
  // Um valor maior que o anterior quer dizer que o item foi trocado, então o ritmo antigo não vale.
  if (previous && previous.percent > measured.percent) {
    const elapsed = months(parseLocalDate(previous.date), parseLocalDate(measured.date))
    if (elapsed >= 1) {
      monthlyLoss = (previous.percent - measured.percent) / elapsed
      observed = true
    }
  }
  const elapsed = Math.max(0, months(parseLocalDate(measured.date), now))
  const percent = Math.max(0, Math.round(measured.percent - monthlyLoss * elapsed))
  return { percent, measured, monthlyLoss, observed }
}
