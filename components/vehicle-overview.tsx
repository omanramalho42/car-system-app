"use client"

import { Bell, Check, FileText, Fuel, StickyNote } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { formatDate, parseLocalDate } from "@/lib/dates"
import { MileageReminders } from "@/components/vehicle-insights/mileage-reminders"
import { OdometerForm } from "@/components/vehicle-insights/odometer-form"
import { averageConsumption, formatConsumption } from "@/lib/fuel"
import { alertDueText, currentOdometer, getActiveReminders, getMileageReminders } from "@/lib/mileage"
import { isAlertOverdue, vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { cn } from "@/lib/utils"

export type RecordTab = "alerts" | "fuel" | "invoices" | "notes"

const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

function recentRecords(vehicle: PersonalVehicle) {
  return [
    ...vehicle.fuelRecords.map((r) => ({
      id: r.id,
      tab: "fuel" as const,
      icon: Fuel,
      title: `Abastecimento de ${r.liters.toLocaleString("pt-BR")} L`,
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
  onOpenModel,
}: {
  vehicle: PersonalVehicle
  onOpenTab: (tab: RecordTab) => void
  onCreate: (tab: RecordTab) => void
  onOpenModel: () => void
}) {
  const pending = vehicle.alerts
    .filter((a) => !a.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const recent = recentRecords(vehicle)
  const fuelCost = vehicle.fuelRecords.reduce((sum, r) => sum + r.cost, 0)
  const invoiceCost = vehicle.invoices.reduce((sum, i) => sum + i.cost, 0)
  const odometer = currentOdometer(vehicle)
  const hasPlan = getMileageReminders(vehicle).length > 0
  const reminders = getActiveReminders(vehicle)

  const stats = [
    { label: "Quilometragem", value: odometer !== null ? `${odometer.toLocaleString("pt-BR")} km` : "Sem dados" },
    { label: "Consumo médio", value: formatConsumption(averageConsumption(vehicle.fuelRecords)) },
    { label: "Combustível", value: formatCurrency(fuelCost) },
    { label: "Notas fiscais", value: formatCurrency(invoiceCost) },
  ]

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card p-4">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold text-foreground">Revisões por quilometragem</h2>
          <Button variant="ghost" size="sm" onClick={onOpenModel}>
            Ficha do modelo
          </Button>
        </div>
        <div className="flex flex-col gap-4">
          <OdometerForm vehicle={vehicle} />
          {reminders.length > 0 ? (
            <MileageReminders vehicle={vehicle} reminders={reminders} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {!hasPlan
                ? "Ainda não há intervalos pesquisados para este carro. Você pode criar um alerta com a quilometragem do manual."
                : odometer === null
                  ? "Informe a quilometragem para receber os avisos de revisão deste carro."
                  : "Nenhuma revisão perto de vencer."}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold text-foreground">Alertas pendentes</h2>
          {pending.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onOpenTab("alerts")}>
              Ver todos ({pending.length})
            </Button>
          )}
        </div>
        {pending.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Nada pendente neste veículo.</p>
            <Button variant="outline" size="sm" onClick={() => onCreate("alerts")}>
              <Bell className="h-4 w-4" />
              Criar alerta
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
                      {alert.part && `${pieceLabel(alert.part, alert.partPosition as Position | undefined)} · `}
                      {alertDueText(alert, odometer)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      vehicleStore.toggleAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                      toast.success("Alerta concluído!")
                    }}
                  >
                    <Check className="h-4 w-4" />
                    Concluir
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 font-bold text-foreground">Últimos registros</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Abastecimentos, notas fiscais e anotações aparecem aqui conforme você registra.
          </p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {recent.map((record) => {
              const Icon = record.icon
              return (
                <li key={record.id}>
                  <button
                    type="button"
                    onClick={() => onOpenTab(record.tab)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm transition-colors hover:bg-secondary"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{record.title}</span>
                    <span className="hidden text-muted-foreground sm:inline">{formatDate(record.date)}</span>
                    <span className="shrink-0 tabular-nums text-foreground sm:min-w-24 sm:text-right">{record.value}</span>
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
