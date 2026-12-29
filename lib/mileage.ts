import { getVehicleInsights, type VehicleInsight } from "./vehicle-insights"
import { formatDate } from "./dates"
import { activeTranslator } from "./i18n/active"
import { isAlertOverdue, type Alert, type PersonalVehicle } from "./vehicle-store"

/** Quilometragem mais recente entre a informada a mao, a dos abastecimentos e a das manutencoes. */
export function currentOdometer(vehicle: PersonalVehicle): number | null {
  const readings = [
    ...vehicle.fuelRecords.map((r) => ({ km: r.odometer, date: r.date.slice(0, 10) })),
    ...(vehicle.maintenance ?? []).map((m) => ({ km: m.mileage ?? 0, date: m.date.slice(0, 10) })),
  ].filter((r) => r.km > 0)
  // Uma correcao feita a mao vale mais que abastecimentos anteriores, mesmo com numero menor.
  const manualDate = vehicle.odometerDate
  if (vehicle.odometer !== undefined && manualDate) {
    const newer = readings.filter((r) => r.date > manualDate)
    return newer.length > 0 ? Math.max(...newer.map((r) => r.km)) : vehicle.odometer
  }
  return readings.length > 0 ? Math.max(...readings.map((r) => r.km)) : null
}

/**
 * - "overdue": passou da quilometragem prevista;
 * - "soon": falta pouco;
 * - "unknown": o carro ja passou do primeiro intervalo e nao ha registro da ultima troca;
 * - "ok": ainda longe;
 * - "no-odometer": falta informar a quilometragem do carro.
 */
export type ReminderStatus = "overdue" | "soon" | "unknown" | "ok" | "no-odometer"

export interface MileageReminder {
  insight: VehicleInsight
  status: ReminderStatus
  everyKm: number
  /** Quilometragem do proximo servico. */
  dueKm: number
  /** Quanto falta; negativo quando ja passou. */
  remainingKm: number | null
  lastKm?: number
  muted: boolean
}

const order: ReminderStatus[] = ["overdue", "unknown", "soon", "no-odometer", "ok"]

/** O aviso comeca quando falta 10% do intervalo, entre 1.000 e 5.000 km. */
export function noticeKm(everyKm: number) {
  return Math.min(5000, Math.max(1000, everyKm * 0.1))
}

export function getMileageReminders(vehicle: PersonalVehicle): MileageReminder[] {
  const odometer = currentOdometer(vehicle)
  return getVehicleInsights(vehicle)
    .filter((insight) => insight.kind === "maintenance" && insight.everyKm)
    .map((insight): MileageReminder => {
      const record = vehicle.service?.[insight.id]
      const everyKm = record?.everyKm ?? insight.everyKm!
      const lastKm = record?.lastKm
      const dueKm = (lastKm ?? 0) + everyKm
      const base = { insight, everyKm, dueKm, lastKm, muted: record?.muted ?? false }
      if (odometer === null) return { ...base, status: "no-odometer", remainingKm: null }
      const remainingKm = dueKm - odometer
      if (remainingKm > noticeKm(everyKm)) return { ...base, status: "ok", remainingKm }
      if (remainingKm > 0) return { ...base, status: "soon", remainingKm }
      return { ...base, status: lastKm === undefined ? "unknown" : "overdue", remainingKm }
    })
    .sort(
      (a, b) =>
        order.indexOf(a.status) - order.indexOf(b.status) || (a.remainingKm ?? a.dueKm) - (b.remainingKm ?? b.dueKm)
    )
}

/** So o que pede atencao agora, para contadores e para a central de alertas. */
export function getActiveReminders(vehicle: PersonalVehicle) {
  return getMileageReminders(vehicle).filter(
    (r) => !r.muted && (r.status === "overdue" || r.status === "soon" || r.status === "unknown")
  )
}

export const formatKm = (km: number) => `${activeTranslator().formatNumber(Math.round(km))} km`

export function reminderText(reminder: MileageReminder) {
  const { t } = activeTranslator()
  const due = formatKm(reminder.dueKm)
  switch (reminder.status) {
    case "overdue":
      return t("Passou {km} do previsto ({due})", { km: formatKm(-reminder.remainingKm!), due })
    case "soon":
      return t("Faltam {km} (aos {due})", { km: formatKm(reminder.remainingKm!), due })
    case "unknown":
      return t("Sem registro da última vez. Informe a quilometragem em que foi feito.")
    case "ok":
      return t("Aos {due}, faltam {km}", { due, km: formatKm(reminder.remainingKm!) })
    case "no-odometer":
      return t("A cada {km}", { km: formatKm(reminder.everyKm) })
  }
}

/** Quando vence um alerta criado pelo dono, por data ou por quilometragem. */
export function alertDueText(alert: Alert, odometer: number | null) {
  const { t } = activeTranslator()
  const date = formatDate(alert.dueDate)
  if (isAlertOverdue(alert)) return t("Atrasado desde {date}", { date })
  if (isAlertOverdue(alert, odometer)) return t("Chegou aos {km}", { km: formatKm(alert.dueMileage!) })
  if (alert.dueMileage) return t("Vence em {date} ou aos {km}", { date, km: formatKm(alert.dueMileage) })
  return t("Vence em {date}", { date })
}
