"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/lib/i18n"
import { requestQuote } from "@/lib/quotes/actions"
import { formatPhone } from "@/lib/shops/format"
import { usePersonalVehicles } from "@/lib/vehicle-store"
import { focusFirstError } from "./focus-error"

const toNumber = (value: string) => (value.trim() === "" ? null : Number(value))

export function RequestForm({ slug, initialProblem }: { slug: string; initialProblem: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const vehicles = usePersonalVehicles()
  const [form, setForm] = useState({
    make: "",
    model: "",
    year: "",
    plate: "",
    mileage: "",
    phone: "",
    problem: initialProblem,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (values: Partial<typeof form>) => setForm((current) => ({ ...current, ...values }))
  const error = (path: string) => (errors[path] ? t(errors[path]) : undefined)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await requestQuote(slug, {
        vehicleMake: form.make,
        vehicleModel: form.model,
        vehicleYear: Number(form.year),
        vehiclePlate: form.plate,
        vehicleMileage: toNumber(form.mileage),
        customerPhone: form.phone,
        problem: form.problem,
      })
      if (result.ok) {
        toast.success(t("Pedido enviado à oficina."))
        router.push(`/orcamentos/${result.id}`)
        return
      }
      setErrors(result.fields ?? {})
      // No celular, o aviso cobriria o botão de enviar; o campo já mostra o erro.
      if (!(await focusFirstError())) toast.error(t(result.error))
    } catch {
      toast.error(t("Não foi possível enviar. Confira sua conexão e tente de novo."))
    }
    setSaving(false)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {vehicles.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">{t("Usar um dos seus veículos")}</p>
          <ul className="flex flex-wrap gap-2">
            {vehicles.map((v) => {
              const selected = form.make === v.makeName && form.model === v.modelName && form.year === String(v.year)
              return (
                <li key={`${v.makeId}-${v.modelId}-${v.year}`}>
                  <Button
                    type="button"
                    size="sm"
                    variant={selected ? "default" : "secondary"}
                    aria-pressed={selected}
                    className="h-auto min-h-9 whitespace-normal"
                    onClick={() => set({ make: v.makeName, model: v.modelName, year: String(v.year) })}
                  >
                    {v.makeName} {v.modelName} {v.year}
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-[1fr_1fr_7rem]">
        <FormField label={t("Marca")} error={error("vehicleMake")}>
          {(field) => <Input {...field} required maxLength={60} value={form.make} onChange={(e) => set({ make: e.target.value })} />}
        </FormField>
        <FormField label={t("Modelo e versão")} error={error("vehicleModel")}>
          {(field) => <Input {...field} required maxLength={80} value={form.model} onChange={(e) => set({ model: e.target.value })} />}
        </FormField>
        <FormField label={t("Ano")} error={error("vehicleYear")}>
          {(field) => (
            <Input {...field} required type="number" inputMode="numeric" value={form.year} onChange={(e) => set({ year: e.target.value })} />
          )}
        </FormField>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <FormField label={t("Placa (opcional)")} error={error("vehiclePlate")}>
          {(field) => (
            <Input {...field} maxLength={8} autoCapitalize="characters" value={form.plate} onChange={(e) => set({ plate: e.target.value.toUpperCase() })} />
          )}
        </FormField>
        <FormField label={t("Quilometragem (opcional)")} error={error("vehicleMileage")}>
          {(field) => (
            <Input {...field} type="number" inputMode="numeric" min={0} value={form.mileage} onChange={(e) => set({ mileage: e.target.value })} />
          )}
        </FormField>
        <FormField label={t("WhatsApp (opcional)")} error={error("customerPhone")}>
          {(field) => (
            <Input {...field} type="tel" autoComplete="tel-national" value={form.phone} onChange={(e) => set({ phone: formatPhone(e.target.value) })} />
          )}
        </FormField>
      </div>
      <FormField
        label={t("O que o carro precisa")}
        hint={t("Conte o que você percebeu: barulho, quando acontece, se alguma peça já foi trocada.")}
        error={error("problem")}
      >
        {(field) => (
          <Textarea {...field} required rows={5} maxLength={2000} value={form.problem} onChange={(e) => set({ problem: e.target.value })} />
        )}
      </FormField>
      <Button type="submit" size="lg" className="self-start" disabled={saving}>
        {saving && <Spinner />}
        {t("Enviar pedido")}
      </Button>
    </form>
  )
}
