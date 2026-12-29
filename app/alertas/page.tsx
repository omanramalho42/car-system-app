"use client"

import { usePersonalVehicles, vehicleStore, isAlertOverdue } from "@/lib/vehicle-store"
import { currentOdometer, alertDueText, getActiveReminders } from "@/lib/mileage"
import { MileageReminders } from "@/components/vehicle-insights/mileage-reminders"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import {
  Bell,
  AlertTriangle,
  Calendar,
  Check,
  Car,
  Trash2,
  Wrench,
  CheckCircle2,
  Tag,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import Link from "next/link"
import { msg, useI18n } from "@/lib/i18n"

const alertTypes: Record<string, { label: string; icon: typeof Bell }> = {
  maintenance: { label: msg("Manutenção"), icon: Wrench },
  inspection: { label: msg("Inspeção"), icon: CheckCircle2 },
  insurance: { label: msg("Seguro"), icon: Tag },
  other: { label: msg("Outro"), icon: Bell },
}

export default function AlertasPage() {
  const { t } = useI18n()
  const vehicles = usePersonalVehicles()

  const allAlerts = vehicles.flatMap((v) =>
    v.alerts.map((a) => ({
      ...a,
      vehicleName: `${v.makeName} ${v.modelName} ${v.year}`,
      makeId: v.makeId,
      modelId: v.modelId,
      year: v.year,
      odometer: currentOdometer(v),
    }))
  )
  const byMileage = vehicles
    .map((vehicle) => ({ vehicle, reminders: getActiveReminders(vehicle) }))
    .filter(({ reminders }) => reminders.length > 0)

  const pending = allAlerts
    .filter((a) => !a.completed)
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
  const completed = allAlerts.filter((a) => a.completed)

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">{t("Central de Alertas")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Todos os alertas e lembretes dos seus veículos em um só lugar")}
        </p>
      </div>

      {allAlerts.length === 0 && byMileage.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-border bg-card py-24">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <Bell className="h-10 w-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground">
              {t("Nenhum alerta registrado")}
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {t("Adicione veículos pessoais e crie alertas para acompanhar manutenções")}
            </p>
          </div>
          <Link href="/explorar">
            <Button>{t("Explorar Veículos")}</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {byMileage.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Por quilometragem ({count})", {
                  count: byMileage.reduce((sum, { reminders }) => sum + reminders.length, 0),
                })}
              </h2>
              {byMileage.map(({ vehicle, reminders }) => {
                const key = `${vehicle.makeId}-${vehicle.modelId}-${vehicle.year}`
                return (
                  <div key={key} className="rounded-xl border border-border bg-card p-4">
                    <Link href={`/veiculos/${key}`} className="mb-3 block font-bold text-foreground hover:underline">
                      {vehicle.makeName} {vehicle.modelName} {vehicle.year}
                    </Link>
                    <MileageReminders vehicle={vehicle} reminders={reminders} />
                  </div>
                )
              })}
            </div>
          )}
          {pending.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Pendentes ({count})", { count: pending.length })}
              </h2>
              {pending.map((alert) => {
                const AlertIcon = alertTypes[alert.type]?.icon || Bell
                const overdue = isAlertOverdue(alert, alert.odometer)
                return (
                  <div
                    key={alert.id}
                    className={`group flex items-start gap-4 rounded-xl border bg-card p-5 transition-colors ${
                      overdue
                        ? "border-destructive/50 hover:border-destructive"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <button
                      onClick={() => {
                        vehicleStore.toggleAlert(alert.makeId, alert.modelId, alert.year, alert.id)
                        toast.success(t("Alerta concluído!"))
                      }}
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground transition-colors hover:border-primary hover:bg-primary/10"
                    >
                      <span className="sr-only">{t("Concluir")}</span>
                    </button>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-foreground">{alert.title}</h3>
                        {overdue && (
                          <Badge variant="destructive" className="gap-1 text-xs">
                            <AlertTriangle className="h-3 w-3" />
                            {t("Atrasado")}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-primary">
                        <Car className="me-1 inline h-3 w-3" />
                        {alert.vehicleName}
                        {alert.part && ` · ${t(pieceLabel(alert.part, alert.partPosition as Position | undefined))}`}
                      </p>
                      {alert.description && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {alert.description}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-3">
                        <Badge variant="outline" className="gap-1 text-xs">
                          <AlertIcon className="h-3 w-3" />
                          {t((alertTypes[alert.type] ?? alertTypes.other).label)}
                        </Badge>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {alertDueText(alert, alert.odometer)}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                      onClick={() => {
                        vehicleStore.removeAlert(alert.makeId, alert.modelId, alert.year, alert.id)
                        toast.success(t("Alerta removido"))
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              })}
            </div>
          )}

          {completed.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Concluídos ({count})", { count: completed.length })}
              </h2>
              {completed.map((alert) => (
                <div
                  key={alert.id}
                  className="group flex items-start gap-4 rounded-xl border border-border bg-card/50 p-4 opacity-60"
                >
                  <button
                    onClick={() => {
                      vehicleStore.toggleAlert(alert.makeId, alert.modelId, alert.year, alert.id)
                      toast.info(t("Alerta reaberto"))
                    }}
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <div className="flex-1">
                    <h3 className="font-bold text-foreground line-through">{alert.title}</h3>
                    <p className="text-xs text-muted-foreground">{alert.vehicleName}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                    onClick={() => {
                      vehicleStore.removeAlert(alert.makeId, alert.modelId, alert.year, alert.id)
                      toast.success(t("Alerta removido"))
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
