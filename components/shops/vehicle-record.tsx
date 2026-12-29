"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Link2, Pencil, Phone, Plus, Send, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { businessToday, formatDate, formatDay } from "@/lib/dates"
import { msg, useI18n } from "@/lib/i18n"
import { addMeasurement, deleteVehicle, inviteCustomer } from "@/lib/shops/business-actions"
import type { VehicleDetail } from "@/lib/shops/business-queries"
import { formatPhone } from "@/lib/shops/format"
import { latestMeasurements, measurementLabels, type MeasurementItem } from "@/lib/shops/measurements"
import type { ShopAccess } from "@/lib/shops/queries"
import { ConfirmDialog } from "./confirm-dialog"
import { FormDialog } from "./form-dialog"
import { FormField } from "./form-field"
import { HealthBar } from "./health-bar"
import { InviteLink } from "./invite-link"
import { useAction } from "./use-action"
import { VehicleDialog } from "./vehicle-dialog"

const statusLabels = { todo: msg("A fazer"), doing: msg("Em andamento"), done: msg("Concluída") }

export function VehicleRecord({
  shopId,
  shopName,
  vehicle,
  role,
}: {
  shopId: string
  shopName: string
  vehicle: VehicleDetail
  role: ShopAccess["role"]
}) {
  const { t, locale, formatNumber } = useI18n()
  const router = useRouter()
  const { pending, run } = useAction()
  const [open, setOpen] = useState<"edit" | "measure" | "delete" | null>(null)
  const [invitePath, setInvitePath] = useState<string | null>(null)
  const owner = role === "owner"
  const back = `/minha-loja/${shopId}/${owner ? "veiculos" : "tarefas"}`
  const name = `${vehicle.make} ${vehicle.model} ${vehicle.year}`

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ms-3 mb-4">
        <Link href={back}>
          <ArrowLeft className="rtl:rotate-180" />
          {owner ? t("Todos os veículos") : t("Suas tarefas")}
        </Link>
      </Button>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold text-foreground">{name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[vehicle.plate, vehicle.mileage !== null && `${formatNumber(vehicle.mileage)} km`].filter(Boolean).join(", ")}
          </p>
        </div>
        {owner && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpen("edit")}>
              <Pencil />
              {t("Editar")}
            </Button>
            <Button variant="ghost" size="icon" aria-label={t("Excluir {name}", { name })} onClick={() => setOpen("delete")}>
              <Trash2 />
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-foreground">{t("Saúde medida na loja")}</h3>
              <Button size="sm" onClick={() => setOpen("measure")}>
                <Plus />
                {t("Nova medição")}
              </Button>
            </div>
            {vehicle.measurements.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("Meça bateria, pneus, freios ou óleo. O valor vale até a próxima visita.")}
              </p>
            ) : (
              <>
                <div className="grid gap-6 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
                  {latestMeasurements(vehicle.measurements).map((m) => (
                    <HealthBar
                      key={m.id}
                      label={t(measurementLabels[m.item])}
                      percent={m.percent}
                      note={t("Medido em {date}", { date: formatDate(m.measuredOn) })}
                    />
                  ))}
                </div>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer py-2 text-muted-foreground hover:text-foreground">
                    {t("Todas as medições")}
                  </summary>
                  <ul className="mt-1 divide-y divide-border">
                    {vehicle.measurements.map((m) => (
                      <li key={m.id} className="flex justify-between gap-4 py-2">
                        <span className="text-foreground">{t(measurementLabels[m.item])}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {m.percent}%, {formatDate(m.measuredOn)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            )}
          </section>

          <section>
            <h3 className="mb-4 font-bold text-foreground">{t("Serviços e tarefas")}</h3>
            {vehicle.tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("Nenhuma tarefa para este veículo.")}</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {vehicle.tasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4">
                    <span className="min-w-0">
                      <span className="block break-words text-foreground">{task.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {task.assignee?.name ?? t("Sem responsável")}
                      </span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {task.completedAt
                        ? t("Concluída em {date}", { date: formatDay(task.completedAt, locale) })
                        : t(statusLabels[task.status])}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {vehicle.ownership === "customer" && (
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <h3 className="font-bold text-foreground">{t("Cliente")}</h3>
              <p className="break-words text-foreground">{vehicle.customerName}</p>
              {owner && vehicle.customerPhone && (
                <a
                  href={`https://wa.me/55${vehicle.customerPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <Phone className="size-4" />
                  {formatPhone(vehicle.customerPhone)}
                </a>
              )}
              {vehicle.customerUserId ? (
                <>
                  <Badge variant="outline">
                    <Link2 />
                    {t("Ligado à conta")}
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    {t("O cliente vê as medições e os serviços concluídos. As anotações internas não aparecem para ele.")}
                  </p>
                </>
              ) : (
                owner && (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {t("Envie um convite para o cliente acompanhar as medições e os serviços concluídos pelo app.")}
                    </p>
                    <Button
                      variant="secondary"
                      disabled={pending}
                      onClick={() =>
                        run(() => inviteCustomer(shopId, vehicle.id), undefined, ({ path }) => setInvitePath(path))
                      }
                    >
                      <Send />
                      {t("Convidar cliente")}
                    </Button>
                  </>
                )
              )}
            </section>
          )}
          {vehicle.notes && (
            <section className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-2 font-bold text-foreground">{t("Anotações internas")}</h3>
              <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{vehicle.notes}</p>
            </section>
          )}
        </div>
      </div>

      {open === "edit" && <VehicleDialog shopId={shopId} vehicle={vehicle} onClose={() => setOpen(null)} />}
      {open === "measure" && <MeasurementDialog shopId={shopId} vehicleId={vehicle.id} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <ConfirmDialog
          title={t("Excluir {name}?", { name })}
          description={t("As medições também são apagadas, e o cliente deixa de ver o veículo. Não dá para desfazer.")}
          onConfirm={() =>
            run(() => deleteVehicle(shopId, vehicle.id), t("Veículo excluído."), () => router.replace(back))
          }
          onClose={() => setOpen(null)}
        />
      )}
      {invitePath && (
        <InviteLink
          title={t("Convite para o cliente")}
          path={invitePath}
          phone={vehicle.customerPhone}
          message={t("{shop} convidou você para acompanhar o {vehicle} pelo AutoGest:", { shop: shopName, vehicle: name })}
          onClose={() => setInvitePath(null)}
        />
      )}
    </>
  )
}

function MeasurementDialog({
  shopId,
  vehicleId,
  onClose,
}: {
  shopId: string
  vehicleId: string
  onClose: () => void
}) {
  const { t } = useI18n()
  const [item, setItem] = useState<MeasurementItem>("battery")
  const [percent, setPercent] = useState("")
  const [measuredOn, setMeasuredOn] = useState(businessToday)
  return (
    <FormDialog
      title={t("Nova medição")}
      description={t("Informe quanto resta de vida útil: 100% é novo, 0% é hora de trocar.")}
      success={t("Medição salva.")}
      onClose={onClose}
      onSubmit={() =>
        addMeasurement(shopId, vehicleId, { item, percent: percent.trim() ? Number(percent) : NaN, measuredOn })
      }
    >
      {(errors) => (
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField label={t("Item")} error={errors.item}>
            {(field) => (
              <Select value={item} onValueChange={(value) => setItem(value as MeasurementItem)}>
                <SelectTrigger {...field} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(measurementLabels).map(([id, label]) => (
                    <SelectItem key={id} value={id}>
                      {t(label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label={t("Saúde (%)")} error={errors.percent}>
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
              />
            )}
          </FormField>
          <FormField label={t("Data")} error={errors.measuredOn}>
            {(field) => (
              <Input
                {...field}
                type="date"
                max={businessToday()}
                value={measuredOn}
                onChange={(e) => setMeasuredOn(e.target.value)}
              />
            )}
          </FormField>
        </div>
      )}
    </FormDialog>
  )
}
