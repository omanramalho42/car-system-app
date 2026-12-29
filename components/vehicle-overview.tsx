"use client"

import { Bell, Check, FileText, Fuel, StickyNote, Wrench } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { VehicleHealth } from "@/components/vehicle-health"
import { formatDate, parseLocalDate } from "@/lib/dates"
import { MileageReminders } from "@/components/vehicle-insights/mileage-reminders"
import { OdometerForm } from "@/components/vehicle-insights/odometer-form"
import { averageConsumption, formatConsumption } from "@/lib/fuel"
import { alertDueText, currentOdometer, getActiveReminders, getMileageReminders } from "@/lib/mileage"
import { isAlertOverdue, vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"
import type { Translator } from "@/lib/i18n/translator"

export type RecordTab = "alerts" | "fuel" | "invoices" | "notes"

function recentRecords(vehicle: PersonalVehicle, { t, formatCurrency, formatNumber }: Translator) {
  return [
    ...vehicle.maintenance.map((m) => ({
      id: m.id,
      part: m.part,
      icon: Wrench,
      title: `${t(pieceLabel(m.part, m.partPosition as Position | undefined))}: ${m.title}`,
      date: m.date,
      value: m.cost > 0 ? formatCurrency(m.cost) : "",
    })),
    ...vehicle.fuelRecords.map((r) => ({
      id: r.id,
      tab: "fuel" as const,
      icon: Fuel,
      title: t("Abastecimento de {liters} L", { liters: formatNumber(r.liters) }),
      date: r.date,
      value: formatCurrency(r.cost),
    })),
    ...vehicle.invoices.map((i) => ({
      id: i.id,
      tab: "invoices" as const,
      icon: FileText,
      title: i.title,
      date: i.date,
      value: formatCurrency(i.cost),
    })),
    ...vehicle.notes
      .filter((n) => !n.part)
      .map((n) => ({ id: n.id, tab: "notes" as const, icon: StickyNote, title: n.title, date: n.createdAt, value: "" })),
  ]
    .sort((a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime())
    .slice(0, 5)
}

export function VehicleOverview({
  vehicle,
  onOpenTab,
  onCreate,
  onOpenPart,
  onOpenModel,
}: {
  vehicle: PersonalVehicle
  onOpenTab: (tab: RecordTab) => void
  onCreate: (tab: RecordTab) => void
  onOpenPart: (part: string) => void
  onOpenModel: () => void
}) {
  const i18n = useI18n()
  const { t, formatCurrency, formatNumber } = i18n
  const pending = vehicle.alerts
    .filter((a) => !a.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const recent = recentRecords(vehicle, i18n)
  const sum = (records: { cost: number }[]) => formatCurrency(records.reduce((total, r) => total + r.cost, 0))
  const odometer = currentOdometer(vehicle)
  const hasPlan = getMileageReminders(vehicle).length > 0
  const reminders = getActiveReminders(vehicle)

  const stats = [
    { label: t("Quilometragem"), value: odometer !== null ? `${formatNumber(odometer)} km` : t("Sem dados") },
    { label: t("Consumo médio"), value: formatConsumption(averageConsumption(vehicle.fuelRecords)) },
    { label: t("Combustível"), value: sum(vehicle.fuelRecords) },
    { label: t("Manutenções"), value: sum(vehicle.maintenance) },
    { label: t("Notas fiscais"), value: sum(vehicle.invoices) },
  ]

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card p-4 max-sm:last:col-span-2">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <VehicleHealth vehicle={vehicle} />

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold text-foreground">{t("Revisões por quilometragem")}</h2>
          <Button variant="ghost" size="sm" onClick={onOpenModel}>
            {t("Ficha do modelo")}
          </Button>
        </div>
        <div className="flex flex-col gap-4">
          <OdometerForm vehicle={vehicle} />
          {reminders.length > 0 ? (
            <MileageReminders vehicle={vehicle} reminders={reminders} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {!hasPlan
                ? t("Ainda não há intervalos pesquisados para este carro. Você pode criar um alerta com a quilometragem do manual.")
                : odometer === null
                  ? t("Informe a quilometragem para receber os avisos de revisão deste carro.")
                  : t("Nenhuma revisão perto de vencer.")}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold text-foreground">{t("Alertas pendentes")}</h2>
          {pending.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onOpenTab("alerts")}>
              {t("Ver todos ({count})", { count: pending.length })}
            </Button>
          )}
        </div>
        {pending.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{t("Nada pendente neste veículo.")}</p>
            <Button variant="outline" size="sm" onClick={() => onCreate("alerts")}>
              <Bell className="h-4 w-4" />
              {t("Criar alerta")}
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {pending.slice(0, 4).map((alert) => {
              const overdue = isAlertOverdue(alert, odometer)
              return (
                <li key={alert.id} className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                  <span
                    className={cn(
                      "h-2.5 w-2.5 shrink-0 rounded-full",
                      overdue || alert.severity === "critical" ? "bg-destructive" : "bg-accent"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-foreground">{alert.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {alert.part && `${t(pieceLabel(alert.part, alert.partPosition as Position | undefined))} · `}
                      {alertDueText(alert, odometer)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      vehicleStore.toggleAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                      toast.success(t("Alerta concluído!"))
                    }}
                  >
                    <Check className="h-4 w-4" />
                    {t("Concluir")}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="mb-3 font-bold text-foreground">{t("Últimos registros")}</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("Manutenções, abastecimentos, notas fiscais e anotações aparecem aqui conforme você registra.")}
          </p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {recent.map((record) => {
              const Icon = record.icon
              return (
                <li key={record.id}>
                  <button
                    type="button"
                    onClick={() => ("part" in record ? onOpenPart(record.part) : onOpenTab(record.tab))}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-start text-sm transition-colors hover:bg-secondary"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{record.title}</span>
                    <span className="hidden text-muted-foreground sm:inline">{formatDate(record.date)}</span>
                    <span className="shrink-0 tabular-nums text-foreground sm:min-w-24 sm:text-end">{record.value}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
