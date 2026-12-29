"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { MapPinned } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { msg, useI18n } from "@/lib/i18n"
import type { ActionResult } from "@/lib/shops/actions"
import { formatPhone, formatZip } from "@/lib/shops/format"
import { weekdays } from "@/lib/shops/opening-hours"
import { specialties } from "@/lib/shops/specialties"
import type { FieldErrors, ShopInput } from "@/lib/shops/validation"
import { cn } from "@/lib/utils"
import { FormField } from "./form-field"
import type { Point } from "./location-picker"

const LocationPicker = dynamic(() => import("./location-picker"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

export type ShopFormValues = Omit<ShopInput, "lat" | "lng"> & { point: Point | null }

export function ShopForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: ShopFormValues
  submitLabel: string
  onSubmit: (input: ShopInput) => Promise<ActionResult>
}) {
  const { t } = useI18n()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)

  function set<K extends keyof ShopFormValues>(key: K, value: ShopFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors(({ [key === "point" ? "lat" : key]: _cleared, ...rest }) => rest)
  }

  async function findAddress() {
    setLocating(true)
    try {
      const { street, number, city, state } = values
      const response = await fetch(`/api/geocode?${new URLSearchParams({ street, number, city, state })}`)
      const body = await response.json()
      if (!response.ok) {
        toast.error(t(body.error))
        return
      }
      set("point", { lat: body.lat, lng: body.lng })
      if (!body.precise) toast.info(t("Achei só a região. Arraste o marcador até a porta da loja."))
    } catch {
      toast.error(t("Sem conexão. Marque o ponto no mapa."))
    } finally {
      setLocating(false)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const { point, ...rest } = values
    if (!point) {
      setErrors({ lat: msg("Marque a loja no mapa.") })
      form.querySelector("[data-location]")?.scrollIntoView({ block: "center" })
      return
    }
    setSaving(true)
    try {
      const result = await onSubmit({ ...rest, ...point })
      if (!result.ok) {
        setErrors(result.fields ?? {})
        toast.error(t(result.error))
        requestAnimationFrame(() => form.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" }))
      }
    } catch {
      toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
    } finally {
      setSaving(false)
    }
  }

  const input = (key: "name" | "street" | "number" | "complement" | "district" | "city", props = {}) =>
    ({
      value: values[key] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => set(key, event.target.value),
      ...props,
    }) as const

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-10">
      <section className="flex flex-col gap-5">
        <h2 className="text-lg font-bold text-foreground">{t("Como os clientes veem a loja")}</h2>
        <FormField label={t("Nome da loja")} error={errors.name}>
          {(field) => <Input {...field} {...input("name")} maxLength={80} />}
        </FormField>
        <FormField label={t("Descrição")} hint={t("Conte o que a loja faz de melhor.")} error={errors.description}>
          {(field) => (
            <Textarea
              {...field}
              rows={4}
              maxLength={1000}
              value={values.description}
              onChange={(event) => set("description", event.target.value)}
            />
          )}
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label={t("Telefone")} error={errors.phone}>
            {(field) => (
              <Input
                {...field}
                type="tel"
                value={formatPhone(values.phone)}
                onChange={(event) => set("phone", event.target.value)}
              />
            )}
          </FormField>
          <FormField label={t("WhatsApp (opcional)")} error={errors.whatsapp}>
            {(field) => (
              <Input
                {...field}
                type="tel"
                value={formatPhone(values.whatsapp)}
                onChange={(event) => set("whatsapp", event.target.value)}
              />
            )}
          </FormField>
        </div>
      </section>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-lg font-bold text-foreground">{t("Especialidades")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {specialties.map(({ id, label, examples, icon: Icon }) => {
            const checked = values.specialties.includes(id)
            return (
              <label
                key={id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-secondary",
                  checked ? "border-primary bg-primary/10" : "border-border"
                )}
              >
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  onCheckedChange={(next) =>
                    set(
                      "specialties",
                      next === true ? [...values.specialties, id] : values.specialties.filter((s) => s !== id)
                    )
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{t(label)}</span>
                  <span className="block text-sm text-muted-foreground">{t(examples)}</span>
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground" />
              </label>
            )
          })}
        </div>
        {errors.specialties && <FieldError>{t(errors.specialties)}</FieldError>}
      </fieldset>

      <section className="flex flex-col gap-5">
        <h2 className="text-lg font-bold text-foreground">{t("Endereço")}</h2>
        <div className="grid gap-5 sm:grid-cols-6">
          <FormField label={t("CEP")} error={errors.zip} className="sm:col-span-2">
            {(field) => (
              <Input
                {...field}
                inputMode="numeric"
                value={formatZip(values.zip)}
                onChange={(event) => set("zip", event.target.value)}
              />
            )}
          </FormField>
          <FormField label={t("Rua")} error={errors.street} className="sm:col-span-4">
            {(field) => <Input {...field} {...input("street")} />}
          </FormField>
          <FormField label={t("Número")} error={errors.number} className="sm:col-span-2">
            {(field) => <Input {...field} {...input("number")} />}
          </FormField>
          <FormField label={t("Complemento (opcional)")} error={errors.complement} className="sm:col-span-4">
            {(field) => <Input {...field} {...input("complement")} />}
          </FormField>
          <FormField label={t("Bairro")} error={errors.district} className="sm:col-span-2">
            {(field) => <Input {...field} {...input("district")} />}
          </FormField>
          <FormField label={t("Cidade")} error={errors.city} className="sm:col-span-3">
            {(field) => <Input {...field} {...input("city")} />}
          </FormField>
          <FormField label={t("UF")} error={errors.state} className="sm:col-span-1">
            {(field) => (
              <Input
                {...field}
                maxLength={2}
                value={values.state}
                onChange={(event) => set("state", event.target.value.toUpperCase())}
              />
            )}
          </FormField>
        </div>
        <div data-location className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-sm text-muted-foreground">
              {t("Busque o endereço e depois arraste o marcador, ou clique no mapa, até o ponto exato da loja.")}
            </p>
            <Button type="button" variant="secondary" onClick={findAddress} disabled={locating}>
              {locating ? <Spinner /> : <MapPinned />}
              {t("Achar no mapa")}
            </Button>
          </div>
          <div className="h-80 overflow-hidden rounded-xl border border-border">
            <LocationPicker value={values.point} onChange={(point) => set("point", point)} />
          </div>
          {(errors.lat || errors.lng) && <FieldError>{t(errors.lat ?? errors.lng)}</FieldError>}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-foreground">{t("Horário de atendimento")}</h2>
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {weekdays.map((name, index) => {
            const day = values.openingHours[index]
            const setDay = (next: typeof day) =>
              set("openingHours", values.openingHours.map((current, i) => (i === index ? next : current)))
            return (
              <li key={name} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
                <label className="flex w-32 items-center gap-3 text-sm font-medium text-foreground">
                  <Switch
                    checked={day !== null}
                    onCheckedChange={(open) => setDay(open ? { open: "08:00", close: "18:00" } : null)}
                  />
                  {t(name)}
                </label>
                {day ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Input
                      type="time"
                      className="w-32 text-foreground"
                      aria-label={t("{day}: abre às", { day: t(name) })}
                      value={day.open}
                      onChange={(event) => setDay({ ...day, open: event.target.value })}
                    />
                    {t("às")}
                    <Input
                      type="time"
                      className="w-32 text-foreground"
                      aria-label={t("{day}: fecha às", { day: t(name) })}
                      value={day.close}
                      onChange={(event) => setDay({ ...day, close: event.target.value })}
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">{t("Fechado")}</span>
                )}
              </li>
            )
          })}
        </ul>
        {errors.openingHours && <FieldError>{t(errors.openingHours)}</FieldError>}
      </section>

      <Button type="submit" size="lg" className="self-start" disabled={saving}>
        {saving && <Spinner />}
        {submitLabel}
      </Button>
    </form>
  )
}
