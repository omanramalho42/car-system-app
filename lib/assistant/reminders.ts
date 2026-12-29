import { averageConsumption } from "@/lib/fuel"
import { currentOdometer, getActiveReminders, reminderText } from "@/lib/mileage"
import type { Translator } from "@/lib/i18n/translator"
import { manualKey } from "@/lib/manual/manager"
import { isAlertOverdue, type PersonalVehicle } from "@/lib/vehicle-store"

export interface Reminder {
  id: string
  text: string
  href: string
}

const NOTICE_KM = 1000

export const vehicleName = (v: Pick<PersonalVehicle, "makeName" | "modelName" | "year">) =>
  `${v.makeName} ${v.modelName} ${v.year}`

/** Avisos que a mascote dá por conta própria, sem IA. */
export function getReminders(vehicles: PersonalVehicle[], { t, formatNumber }: Translator): Reminder[] {
  return vehicles.flatMap((vehicle) => {
    const key = manualKey(vehicle)
    const name = `${vehicle.makeName} ${vehicle.modelName}`
    const href = `/veiculos/${key}`
    const odometer = currentOdometer(vehicle)
    const reminders: Reminder[] = []

    for (const alert of vehicle.alerts) {
      if (alert.completed) continue
      const left = alert.dueMileage && odometer ? alert.dueMileage - odometer : null
      if (left !== null && left <= 0) {
        reminders.push({ id: alert.id, href, text: t('{name}: "{title}" já passou da quilometragem prevista.', { name, title: alert.title }) })
      } else if (left !== null && left <= NOTICE_KM) {
        reminders.push({
          id: alert.id,
          href,
          text: t('{name}: faltam {km} km para "{title}".', { name, km: formatNumber(left), title: alert.title }),
        })
      } else if (isAlertOverdue(alert)) {
        reminders.push({ id: alert.id, href, text: t('{name}: "{title}" está atrasado.', { name, title: alert.title }) })
      }
    }

    for (const reminder of getActiveReminders(vehicle)) {
      reminders.push({
        // Dispensar vale só para este ciclo da revisão.
        id: `${key}-${reminder.insight.id}-${reminder.dueKm}-${reminder.status}`,
        href,
        text: `${name}: ${t(reminder.insight.title)}. ${reminderText(reminder)}`,
      })
    }

    // Os dois últimos trechos contra a média de antes. Combustíveis diferentes não se comparam.
    const records = [...vehicle.fuelRecords].sort((a, b) => a.odometer - b.odometer)
    if (records.length >= 6 && new Set(records.map((r) => r.fuelType)).size === 1) {
      const recent = averageConsumption(records.slice(-3))
      const before = averageConsumption(records.slice(0, -2))
      if (recent && before && recent < before * 0.8) {
        const drop = Math.round((1 - recent / before) * 100)
        reminders.push({
          id: `consumption-${key}-${records.at(-1)!.id}`,
          href,
          text: t("{name}: o consumo piorou {drop}% nos últimos abastecimentos. Vale checar pneus, filtro de ar e velas.", { name, drop }),
        })
      }
    }
    return reminders
  })
}
