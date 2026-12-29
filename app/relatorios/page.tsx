"use client"

import { usePersonalVehicles } from "@/lib/vehicle-store"
import {
  FileText,
  Car,
  DollarSign,
  Wrench,
  StickyNote,
  Camera,
  Bell,
  TrendingUp,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { useI18n } from "@/lib/i18n"

export default function RelatoriosPage() {
  const { t, formatCurrency } = useI18n()
  const vehicles = usePersonalVehicles()

  const stats = vehicles.map((v) => ({
    name: `${v.makeName} ${v.modelName} ${v.year}`,
    key: `${v.makeId}-${v.modelId}-${v.year}`,
    photos: v.photos.length,
    notes: v.notes.length,
    mods: v.modifications.length + v.maintenance.length,
    alerts: v.alerts.filter((a) => !a.completed).length,
    totalAlerts: v.alerts.length,
    completedAlerts: v.alerts.filter((a) => a.completed).length,
    totalCost: [...v.modifications, ...v.maintenance].reduce((acc, m) => acc + m.cost, 0),
  }))

  const grandTotalCost = stats.reduce((acc, s) => acc + s.totalCost, 0)
  const grandTotalMods = stats.reduce((acc, s) => acc + s.mods, 0)
  const grandTotalNotes = stats.reduce((acc, s) => acc + s.notes, 0)
  const grandTotalPhotos = stats.reduce((acc, s) => acc + s.photos, 0)

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">{t("Relatórios")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Visão geral e estatísticas dos seus veículos")}
        </p>
      </div>

      {vehicles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-border bg-card py-24">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <FileText className="h-10 w-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground">{t("Sem dados")}</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {t("Adicione veículos para visualizar relatórios detalhados")}
            </p>
          </div>
          <Link href="/explorar">
            <Button>{t("Explorar Veículos")}</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Overview */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Car className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{vehicles.length}</p>
                  <p className="text-xs text-muted-foreground">{t("Veículos")}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <DollarSign className="h-5 w-5 text-accent" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(grandTotalCost)}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("Total Investido")}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/10">
                  <Wrench className="h-5 w-5 text-chart-3" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{grandTotalMods}</p>
                  <p className="text-xs text-muted-foreground">{t("Modificações")}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/10">
                  <Camera className="h-5 w-5 text-chart-1" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{grandTotalPhotos}</p>
                  <p className="text-xs text-muted-foreground">{t("Fotos")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Per vehicle breakdown */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">{t("Detalhamento por Veículo")}</h2>
            {stats.map((stat) => (
              <div key={stat.key} className="rounded-xl border border-border bg-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-bold text-foreground">{stat.name}</h3>
                  <Link href={`/meus-veiculos/${stat.key}`}>
                    <Button variant="outline" size="sm">
                      {t("Ver Detalhes")}
                    </Button>
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-lg bg-secondary p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{stat.photos}</p>
                    <p className="text-xs text-muted-foreground">{t("Fotos")}</p>
                  </div>
                  <div className="rounded-lg bg-secondary p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{stat.notes}</p>
                    <p className="text-xs text-muted-foreground">{t("Notas")}</p>
                  </div>
                  <div className="rounded-lg bg-secondary p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{stat.mods}</p>
                    <p className="text-xs text-muted-foreground">{t("Mods")}</p>
                  </div>
                  <div className="rounded-lg bg-secondary p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{stat.alerts}</p>
                    <p className="text-xs text-muted-foreground">{t("Alertas")}</p>
                  </div>
                  <div className="rounded-lg bg-secondary p-3 text-center sm:col-span-1 col-span-2">
                    <p className="text-lg font-bold text-accent">
                      {formatCurrency(stat.totalCost)}
                    </p>
                    <p className="text-xs text-muted-foreground">{t("Investido")}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
