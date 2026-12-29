"use client"

import { usePersonalVehicles } from "@/lib/vehicle-store"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { formatDate, parseLocalDate } from "@/lib/dates"
import {
  Wrench,
  Car,
  DollarSign,
  Calendar,
  TrendingUp,
  BarChart3,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { msg, useI18n } from "@/lib/i18n"
import { formatDate } from "@/lib/dates"

const modCategories: Record<string, { label: string; color: string }> = {
  performance: { label: msg("Performance"), color: "bg-chart-1" },
  visual: { label: msg("Visual"), color: "bg-chart-2" },
  comfort: { label: msg("Conforto"), color: "bg-chart-3" },
  safety: { label: msg("Segurança"), color: "bg-chart-4" },
  maintenance: { label: msg("Manutenção"), color: "bg-chart-5" },
}

export default function ManutencaoPage() {
  const { t, formatCurrency } = useI18n()
  const vehicles = usePersonalVehicles()

  const allMods = vehicles.flatMap((v) =>
    [
      ...v.modifications,
      ...v.maintenance.map((m) => ({
        ...m,
        title: `${pieceLabel(m.part, m.partPosition as Position | undefined)}: ${m.title}`,
        description: [m.workshop, m.notes].filter(Boolean).join(". "),
        category: "maintenance",
      })),
    ].map((m) => ({
      ...m,
      vehicleName: `${v.makeName} ${v.modelName} ${v.year}`,
      makeId: v.makeId,
      modelId: v.modelId,
      year: v.year,
    }))
  )

  const totalCost = allMods.reduce((acc, m) => acc + m.cost, 0)

  const categoryCounts = allMods.reduce(
    (acc, m) => {
      acc[m.category] = (acc[m.category] || 0) + 1
      return acc
    },
    {} as Record<string, number>
  )

  const categoryCosts = allMods.reduce(
    (acc, m) => {
      acc[m.category] = (acc[m.category] || 0) + m.cost
      return acc
    },
    {} as Record<string, number>
  )

  const sortedMods = [...allMods].sort(
    (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
  )

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">
          {t("Manutenção e Modificações")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t("Histórico completo de modificações e manutenções dos seus veículos")}
        </p>
      </div>

      {allMods.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-border bg-card py-24">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <Wrench className="h-10 w-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground">
              {t("Nenhuma modificação registrada")}
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {t("Adicione veículos e registre modificações para acompanhar o histórico")}
            </p>
          </div>
          <Link href="/">
            <Button>{t("Explorar Veículos")}</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <BarChart3 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{allMods.length}</p>
                  <p className="text-xs text-muted-foreground">{t("Total Modificações")}</p>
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
                    {formatCurrency(totalCost)}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("Total Investido")}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/10">
                  <TrendingUp className="h-5 w-5 text-chart-3" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(allMods.length > 0 ? totalCost / allMods.length : 0, { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("Custo Médio")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="mb-4 text-lg font-bold text-foreground">{t("Por Categoria")}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(modCategories).map(([key, cat]) => {
                const count = categoryCounts[key] || 0
                const cost = categoryCosts[key] || 0
                if (count === 0) return null
                return (
                  <div
                    key={key}
                    className="flex items-center gap-3 rounded-lg bg-secondary p-3"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${cat.color}`}
                    >
                      <Wrench className="h-4 w-4 text-primary-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {t(cat.label)} ({count})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(cost)}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Timeline */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-foreground">{t("Histórico")}</h2>
            {sortedMods.map((mod) => {
              const cat = modCategories[mod.category]
              return (
                <div
                  key={mod.id}
                  className="flex items-start gap-4 rounded-xl border border-border bg-card p-4"
                >
                  <div
                    className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${cat?.color || "bg-secondary"}`}
                  >
                    <Wrench className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-foreground">{mod.title}</h3>
                        <p className="text-xs text-primary">
                          <Car className="me-1 inline h-3 w-3" />
                          {mod.vehicleName}
                        </p>
                      </div>
                      {mod.cost > 0 && (
                        <span className="text-sm font-bold text-accent">
                          {formatCurrency(mod.cost)}
                        </span>
                      )}
                    </div>
                    {mod.description && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {mod.description}
                      </p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <Badge variant="outline" className="text-xs">
                        {cat && t(cat.label)}
                      </Badge>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {formatDate(mod.date)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
