"use client"

import { Bell, Check, FileText, Fuel, StickyNote, Wrench } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { VehicleHealth } from "@/components/vehicle-health"
import { formatDate, parseLocalDate } from "@/lib/dates"
import { averageConsumption, formatConsumption } from "@/lib/fuel"
import { isAlertOverdue, vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { cn } from "@/lib/utils"

export type RecordTab = "alerts" | "fuel" | "invoices" | "notes"

const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

/** Maior quilometragem já informada em abastecimentos e manutenções. */
export const currentMileage = (vehicle: PersonalVehicle) =>
  Math.max(0, ...vehicle.fuelRecords.map((r) => r.odometer), ...vehicle.maintenance.map((m) => m.mileage ?? 0))

function recentRecords(vehicle: PersonalVehicle) {
  return [
    ...vehicle.maintenance.map((m) => ({
      id: m.id,
      part: m.part,
      icon: Wrench,
      title: `${pieceLabel(m.part, m.partPosition as Position | undefined)}: ${m.title}`,
      date: m.date,
      value: m.cost > 0 ? formatCurrency(m.cost) : "",
    })),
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
  onOpenPart,
}: {
  vehicle: PersonalVehicle
  onOpenTab: (tab: RecordTab) => void
  onCreate: (tab: RecordTab) => void
  onOpenPart: (part: string) => void
}) {
  const pending = vehicle.alerts
    .filter((a) => !a.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const recent = recentRecords(vehicle)
  const sum = (records: { cost: number }[]) => formatCurrency(records.reduce((total, r) => total + r.cost, 0))
  const mileage = currentMileage(vehicle)

  const stats = [
    { label: "Quilometragem", value: mileage ? `${mileage.toLocaleString("pt-BR")} km` : "Sem dados" },
    { label: "Consumo médio", value: formatConsumption(averageConsumption(vehicle.fuelRecords)) },
    { label: "Combustível", value: sum(vehicle.fuelRecords) },
    { label: "Manutenções", value: sum(vehicle.maintenance) },
    { label: "Notas fiscais", value: sum(vehicle.invoices) },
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
              const overdue = isAlertOverdue(alert)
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
                      {overdue ? "Atrasado desde" : "Vence em"} {formatDate(alert.dueDate)}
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

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="mb-3 font-bold text-foreground">Últimos registros</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Manutenções, abastecimentos, notas fiscais e anotações aparecem aqui conforme você registra.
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
