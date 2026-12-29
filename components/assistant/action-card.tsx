"use client"

import { useId, useState } from "react"
import { Bell, Check, FileText, Fuel, Gauge, StickyNote, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { msg, useI18n } from "@/lib/i18n"
import { manualKey } from "@/lib/manual/manager"
import { vehicleName } from "@/lib/assistant/reminders"
import type { ActionInput } from "@/lib/assistant/run-tools"
import { actionSchemas, type ActionName } from "@/lib/assistant/tools"
import type { PendingAction } from "@/lib/assistant/use-assistant"
import type { PersonalVehicle } from "@/lib/vehicle-store"
import { getVehicleInsights } from "@/lib/vehicle-insights"
import { cn } from "@/lib/utils"

interface Field {
  name: string
  label: string
  /** "service" lista as revisões da ficha do veículo escolhido. */
  type: "text" | "number" | "date" | "textarea" | "select" | "service"
  options?: Record<string, string>
  optional?: boolean
  wide?: boolean
}

const cards: Record<ActionName, { title: string; icon: typeof Fuel; fields: Field[] }> = {
  save_fuel: {
    title: msg("Abastecimento"),
    icon: Fuel,
    fields: [
      { name: "date", label: msg("Data"), type: "date" },
      { name: "cost", label: msg("Total (R$)"), type: "number" },
      { name: "liters", label: msg("Litros"), type: "number" },
      { name: "odometer", label: msg("Quilometragem"), type: "number" },
      {
        name: "fuelType",
        label: msg("Combustível"),
        type: "select",
        options: { gasolina: msg("Gasolina"), etanol: msg("Etanol"), diesel: msg("Diesel"), gnv: msg("GNV"), eletrico: msg("Elétrico") },
      },
      { name: "station", label: msg("Posto (opcional)"), type: "text", optional: true },
    ],
  },
  save_expense: {
    title: msg("Nota ou gasto"),
    icon: FileText,
    fields: [
      { name: "title", label: msg("O que foi"), type: "text", wide: true },
      { name: "date", label: msg("Data"), type: "date" },
      { name: "cost", label: msg("Total (R$)"), type: "number" },
      {
        name: "category",
        label: msg("Categoria"),
        type: "select",
        options: {
          repair: msg("Conserto"),
          parts: msg("Peças"),
          insurance: msg("Seguro"),
          inspection: msg("Inspeção"),
          fuel: msg("Combustível"),
          other: msg("Outro"),
        },
      },
      { name: "vendor", label: msg("Loja (opcional)"), type: "text", optional: true },
      { name: "description", label: msg("Detalhes (opcional)"), type: "textarea", optional: true, wide: true },
    ],
  },
  create_alert: {
    title: msg("Lembrete"),
    icon: Bell,
    fields: [
      { name: "title", label: msg("Lembrar de"), type: "text", wide: true },
      { name: "dueDate", label: msg("Data limite"), type: "date" },
      { name: "dueMileage", label: msg("Ou com (km, opcional)"), type: "number", optional: true },
      {
        name: "type",
        label: msg("Tipo"),
        type: "select",
        options: { maintenance: msg("Manutenção"), inspection: msg("Inspeção"), insurance: msg("Seguro"), other: msg("Outro") },
      },
      {
        name: "severity",
        label: msg("Gravidade"),
        type: "select",
        options: { attention: msg("Atenção"), critical: msg("Crítico") },
      },
      { name: "description", label: msg("Detalhes (opcional)"), type: "textarea", optional: true, wide: true },
    ],
  },
  save_odometer: {
    title: msg("Quilometragem"),
    icon: Gauge,
    fields: [{ name: "odometer", label: msg("Quilometragem atual"), type: "number", wide: true }],
  },
  save_service: {
    title: msg("Revisão feita"),
    icon: Wrench,
    fields: [
      { name: "item", label: msg("Serviço"), type: "service", wide: true },
      { name: "lastKm", label: msg("Quilometragem"), type: "number" },
      { name: "lastDate", label: msg("Data"), type: "date" },
    ],
  },
  save_note: {
    title: msg("Anotação"),
    icon: StickyNote,
    fields: [
      { name: "title", label: msg("Título"), type: "text", wide: true },
      { name: "content", label: msg("Texto"), type: "textarea", wide: true },
    ],
  },
}

const selectClass =
  "h-9 w-full rounded-md border border-input bg-input px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function ActionCard({
  action,
  vehicles,
  onFinish,
}: {
  action: PendingAction
  vehicles: PersonalVehicle[]
  onFinish: (input: ActionInput | null) => void
}) {
  const { t } = useI18n()
  const id = useId()
  const { title, icon: Icon, fields } = cards[action.name]
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      ["vehicle", ...fields.map((f) => f.name)].map((name) => [name, String(action.draft[name] ?? "")])
    )
  )
  const [error, setError] = useState("")
  const set = (name: string, value: string) => setValues((all) => ({ ...all, [name]: value }))

  if (action.status !== "pending") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        {action.status === "saved" ? <Check className="h-4 w-4 text-primary" /> : <Icon className="h-4 w-4" />}
        {t(title)} · {action.status === "saved" ? t("salvo") : t("cancelado")}
      </div>
    )
  }

  const vehicle = vehicles.find((v) => manualKey(v) === values.vehicle)
  const services = vehicle ? getVehicleInsights(vehicle).filter((i) => i.kind === "maintenance") : []
  const optionsOf = (field: Field): [string, string][] =>
    field.type === "service"
      ? services.map((s) => [s.id, t(s.title)])
      : Object.entries(field.options!).map(([value, label]) => [value, t(label)])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const input: Record<string, unknown> = { vehicle: values.vehicle }
    for (const field of fields) {
      const value = values[field.name].trim()
      if (value === "" && field.type !== "textarea") continue
      input[field.name] = field.type === "number" ? Number(value) : value
    }
    const parsed = actionSchemas[action.name].safeParse(input)
    if (parsed.success) onFinish(parsed.data)
    else setError(t("Confira os campos: algum valor está faltando ou é inválido."))
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-primary/40 bg-card p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="h-4 w-4 text-primary" />
        {t(title)}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="col-span-2 flex flex-col gap-1">
          <Label htmlFor={`${id}-vehicle`} className="text-xs text-muted-foreground">{t("Veículo")}</Label>
          <select
            id={`${id}-vehicle`}
            required
            value={values.vehicle}
            onChange={(e) => set("vehicle", e.target.value)}
            className={selectClass}
          >
            <option value="" disabled>{t("Escolha o veículo")}</option>
            {vehicles.map((v) => (
              <option key={manualKey(v)} value={manualKey(v)}>{vehicleName(v)}</option>
            ))}
          </select>
        </div>
        {fields.map((field) => {
          const props = {
            id: `${id}-${field.name}`,
            required: !field.optional,
            value: values[field.name],
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
              set(field.name, e.target.value),
          }
          return (
            <div key={field.name} className={cn("flex min-w-0 flex-col gap-1", field.wide && "col-span-2")}>
              <Label htmlFor={props.id} className="text-xs text-muted-foreground">{t(field.label)}</Label>
              {field.type === "textarea" ? (
                <Textarea {...props} className="min-h-14 bg-input" />
              ) : field.type === "select" || field.type === "service" ? (
                <select {...props} className={selectClass}>
                  <option value="" disabled>{t("Escolha")}</option>
                  {optionsOf(field).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              ) : (
                <Input
                  {...props}
                  type={field.type}
                  {...(field.type === "number" && { min: 0, step: "any", inputMode: "decimal" as const })}
                  className="bg-input"
                />
              )}
            </div>
          )
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" className="flex-1">{t("Salvar")}</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => onFinish(null)}>{t("Cancelar")}</Button>
      </div>
    </form>
  )
}
