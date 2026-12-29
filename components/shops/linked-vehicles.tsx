"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Unlink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatDate, formatDay } from "@/lib/dates"
import { useI18n } from "@/lib/i18n"
import { authClient } from "@/lib/auth-client"
import { unlinkVehicle } from "@/lib/shops/business-actions"
import type { LinkedVehicle } from "@/lib/shops/business-queries"
import { latestMeasurements, measurementLabels } from "@/lib/shops/measurements"
import { ConfirmDialog } from "./confirm-dialog"
import { HealthBar } from "./health-bar"
import { useAction } from "./use-action"

/** Carros da pessoa registrados por oficinas. Não aparece para quem não tem nenhum. */
export function LinkedVehicles() {
  const { t, locale } = useI18n()
  const { run } = useAction()
  const userId = authClient.useSession().data?.user.id
  const [vehicles, setVehicles] = useState<LinkedVehicle[]>([])
  const [unlinking, setUnlinking] = useState<LinkedVehicle | null>(null)

  useEffect(() => {
    setVehicles([])
    if (!userId) return
    const controller = new AbortController()
    fetch("/api/linked-vehicles", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then(setVehicles)
      .catch(() => {})
    return () => controller.abort()
  }, [userId])

  if (vehicles.length === 0) return null
  return (
    <section className="mb-10">
      <h2 className="mb-4 text-xl font-bold text-foreground">{t("Nas oficinas")}</h2>
      <ul className="grid items-start gap-4 md:grid-cols-2">
        {vehicles.map((vehicle) => (
          <li key={vehicle.id} className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words font-bold text-foreground">
                  {vehicle.make} {vehicle.model} {vehicle.year}
                </h3>
                <p className="break-words text-sm text-muted-foreground">
                  {vehicle.plate && `${vehicle.plate}, `}
                  {vehicle.shop.published ? (
                    <Link href={`/lojas/${vehicle.shop.slug}`} className="text-primary underline-offset-4 hover:underline">
                      {vehicle.shop.name}
                    </Link>
                  ) : (
                    vehicle.shop.name
                  )}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("Desligar {name}", { name: `${vehicle.make} ${vehicle.model}` })}
                onClick={() => setUnlinking(vehicle)}
              >
                <Unlink />
              </Button>
            </div>
            {vehicle.measurements.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2">
                {latestMeasurements(vehicle.measurements).map((m) => (
                  <HealthBar
                    key={m.id}
                    label={t(measurementLabels[m.item])}
                    percent={m.percent}
                    note={t("Medido em {date}", { date: formatDate(m.measuredOn) })}
                  />
                ))}
              </div>
            )}
            {vehicle.tasks.length > 0 && (
              <div>
                <h4 className="mb-1 text-sm font-medium text-foreground">{t("Serviços concluídos")}</h4>
                <ul className="text-sm text-muted-foreground">
                  {vehicle.tasks.map((task) => (
                    <li key={task.id} className="flex justify-between gap-4 py-1">
                      <span className="min-w-0 break-words">{task.title}</span>
                      {task.completedAt && <span className="tabular-nums">{formatDay(task.completedAt, locale)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {vehicle.measurements.length + vehicle.tasks.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t("A oficina ainda não registrou medições nem serviços concluídos.")}
              </p>
            )}
          </li>
        ))}
      </ul>
      {unlinking && (
        <ConfirmDialog
          title={t("Desligar este veículo da sua conta?")}
          description={t("Você deixa de ver os registros de {shop}. Para voltar a ver, peça um novo convite à loja.", {
            shop: unlinking.shop.name,
          })}
          confirmLabel={t("Desligar")}
          onConfirm={() =>
            run(() => unlinkVehicle(unlinking.id), t("Veículo desligado da sua conta."), () =>
              setVehicles((current) => current.filter((v) => v.id !== unlinking.id))
            )
          }
          onClose={() => setUnlinking(null)}
        />
      )}
    </section>
  )
}
