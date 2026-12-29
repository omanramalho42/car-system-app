"use client"

import { useState } from "react"
import { CalendarClock, ClipboardPen, Pencil, Plus, Trash2, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { businessToday, formatDate, formatDay } from "@/lib/dates"
import { useI18n } from "@/lib/i18n"
import { addEquipmentLog, deleteEquipment, saveEquipment } from "@/lib/shops/business-actions"
import type { Equipment } from "@/lib/shops/business-queries"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "./confirm-dialog"
import { FormDialog } from "./form-dialog"
import { FormField } from "./form-field"
import { HealthBar } from "./health-bar"
import { SectionEmpty } from "./section-empty"
import { useAction } from "./use-action"

export function EquipmentManager({
  shopId,
  equipment,
  canManage,
}: {
  shopId: string
  equipment: Equipment[]
  canManage: boolean
}) {
  const { t, locale } = useI18n()
  const { run } = useAction()
  const [editing, setEditing] = useState<Equipment | "new" | null>(null)
  const [logging, setLogging] = useState<Equipment | null>(null)
  const [deleting, setDeleting] = useState<Equipment | null>(null)
  const today = businessToday()

  const newEquipment = canManage && (
    <Button onClick={() => setEditing("new")}>
      <Plus />
      {t("Novo equipamento")}
    </Button>
  )

  return (
    <>
      {equipment.length === 0 ? (
        <SectionEmpty
          icon={Wrench}
          title={t("Nenhum equipamento")}
          description={t("Cadastre elevador, aspirador, scanner e o que mais precisa de manutenção, e registre a saúde de cada um.")}
        >
          {newEquipment}
        </SectionEmpty>
      ) : (
        <>
          {newEquipment && <div className="mb-4 flex justify-end">{newEquipment}</div>}
          <ul className="grid items-start gap-4 md:grid-cols-2">
            {equipment.map((item) => {
              const measured = item.logs.find((log) => log.health !== null)
              const overdue = item.nextMaintenanceOn !== null && item.nextMaintenanceOn < today
              return (
                <li key={item.id} className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start gap-1">
                    <div className="me-auto min-w-0">
                      <h2 className="break-words font-bold text-foreground">{item.name}</h2>
                      <p className="break-words text-sm text-muted-foreground">
                        {[item.brand, item.serial && t("Série {serial}", { serial: item.serial })].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    {canManage && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("Editar {name}", { name: item.name })}
                          onClick={() => setEditing(item)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("Excluir {name}", { name: item.name })}
                          onClick={() => setDeleting(item)}
                        >
                          <Trash2 />
                        </Button>
                      </>
                    )}
                  </div>
                  {measured ? (
                    <HealthBar
                      label={t("Saúde")}
                      percent={measured.health!}
                      note={t("Medido em {date}", { date: formatDay(measured.createdAt, locale) })}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("Saúde ainda não medida.")}</p>
                  )}
                  {item.nextMaintenanceOn && (
                    <p className={cn("flex items-center gap-2 text-sm", overdue ? "text-red-400" : "text-muted-foreground")}>
                      <CalendarClock className="size-4 shrink-0" />
                      {overdue
                        ? t("Manutenção atrasada desde {date}", { date: formatDate(item.nextMaintenanceOn) })
                        : t("Próxima manutenção em {date}", { date: formatDate(item.nextMaintenanceOn) })}
                    </p>
                  )}
                  <Button size="sm" variant="secondary" className="self-start" onClick={() => setLogging(item)}>
                    <ClipboardPen />
                    {t("Registrar saúde ou observação")}
                  </Button>
                  {item.logs.length > 0 && (
                    <details className="text-sm">
                      <summary className="cursor-pointer py-1 text-muted-foreground hover:text-foreground">
                        {t("Histórico")}
                      </summary>
                      <ul className="mt-1 divide-y divide-border">
                        {item.logs.map((log) => (
                          <li key={log.id} className="py-2">
                            <p className="text-muted-foreground">
                              {[
                                formatDay(log.createdAt, locale),
                                log.author?.name,
                                log.health !== null && `${log.health}%`,
                              ]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                            {log.note && <p className="whitespace-pre-line break-words text-foreground">{log.note}</p>}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {editing && (
        <EquipmentDialog
          shopId={shopId}
          equipment={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {logging && <LogDialog shopId={shopId} equipment={logging} onClose={() => setLogging(null)} />}
      {deleting && (
        <ConfirmDialog
          title={t("Excluir {name}?", { name: deleting.name })}
          description={t("O histórico de saúde e observações também é apagado. Não dá para desfazer.")}
          onConfirm={() => run(() => deleteEquipment(shopId, deleting.id), t("Equipamento excluído."))}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}

function EquipmentDialog({
  shopId,
  equipment,
  onClose,
}: {
  shopId: string
  equipment: Equipment | null
  onClose: () => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(equipment?.name ?? "")
  const [brand, setBrand] = useState(equipment?.brand ?? "")
  const [serial, setSerial] = useState(equipment?.serial ?? "")
  const [nextMaintenanceOn, setNextMaintenanceOn] = useState(equipment?.nextMaintenanceOn ?? "")
  return (
    <FormDialog
      title={equipment ? t("Editar equipamento") : t("Novo equipamento")}
      success={t("Equipamento salvo.")}
      onClose={onClose}
      onSubmit={() => saveEquipment(shopId, equipment?.id ?? null, { name, brand, serial, nextMaintenanceOn })}
    >
      {(errors) => (
        <>
          <FormField label={t("Nome")} error={errors.name}>
            {(field) => (
              <Input
                {...field}
                maxLength={80}
                placeholder={t("Elevador automotivo")}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t("Marca (opcional)")} error={errors.brand}>
              {(field) => <Input {...field} maxLength={80} value={brand} onChange={(e) => setBrand(e.target.value)} />}
            </FormField>
            <FormField label={t("Número de série (opcional)")} error={errors.serial}>
              {(field) => <Input {...field} maxLength={80} value={serial} onChange={(e) => setSerial(e.target.value)} />}
            </FormField>
            <FormField label={t("Próxima manutenção (opcional)")} error={errors.nextMaintenanceOn}>
              {(field) => (
                <Input
                  {...field}
                  type="date"
                  value={nextMaintenanceOn}
                  onChange={(e) => setNextMaintenanceOn(e.target.value)}
                />
              )}
            </FormField>
          </div>
        </>
      )}
    </FormDialog>
  )
}

function LogDialog({ shopId, equipment, onClose }: { shopId: string; equipment: Equipment; onClose: () => void }) {
  const { t } = useI18n()
  const [health, setHealth] = useState("")
  const [note, setNote] = useState("")
  return (
    <FormDialog
      title={equipment.name}
      description={t("Preencha a saúde, uma observação ou os dois.")}
      success={t("Registro salvo.")}
      onClose={onClose}
      onSubmit={() =>
        addEquipmentLog(shopId, equipment.id, { health: health.trim() ? Number(health) : null, note })
      }
    >
      {(errors) => (
        <>
          <FormField label={t("Saúde (%)")} error={errors.health}>
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                className="w-32"
                value={health}
                onChange={(e) => setHealth(e.target.value)}
              />
            )}
          </FormField>
          <FormField label={t("Observação")} error={errors.note}>
            {(field) => (
              <Textarea {...field} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            )}
          </FormField>
        </>
      )}
    </FormDialog>
  )
}
