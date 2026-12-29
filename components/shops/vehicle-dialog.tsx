"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/lib/i18n"
import { saveVehicle } from "@/lib/shops/business-actions"
import type { ShopVehicle } from "@/lib/shops/business-queries"
import { formatPhone } from "@/lib/shops/format"
import { FormDialog } from "./form-dialog"
import { FormField } from "./form-field"

export function VehicleDialog({
  shopId,
  vehicle,
  onClose,
}: {
  shopId: string
  vehicle: ShopVehicle | null
  onClose: () => void
}) {
  const { t } = useI18n()
  const [ownership, setOwnership] = useState<ShopVehicle["ownership"]>(vehicle?.ownership ?? "customer")
  const [values, setValues] = useState({
    make: vehicle?.make ?? "",
    model: vehicle?.model ?? "",
    year: String(vehicle?.year ?? ""),
    plate: vehicle?.plate ?? "",
    mileage: String(vehicle?.mileage ?? ""),
    notes: vehicle?.notes ?? "",
    customerName: vehicle?.customerName ?? "",
    customerPhone: vehicle?.customerPhone ?? "",
  })
  const bind = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  })

  return (
    <FormDialog
      title={vehicle ? t("Editar veículo") : t("Novo veículo")}
      success={t("Veículo salvo.")}
      onClose={onClose}
      onSubmit={() =>
        saveVehicle(shopId, vehicle?.id ?? null, {
          ...values,
          ownership,
          // Vazio vira NaN, e a validação pede o ano.
          year: values.year.trim() ? Number(values.year) : NaN,
          mileage: values.mileage.trim() ? Number(values.mileage) : null,
        })
      }
    >
      {(errors) => (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label={t("De quem é o veículo")}
            value={ownership}
            onValueChange={(value) => value && setOwnership(value as typeof ownership)}
          >
            <ToggleGroupItem value="customer" className="px-5">
              {t("De cliente")}
            </ToggleGroupItem>
            <ToggleGroupItem value="shop" className="px-5">
              {t("Da empresa")}
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t("Marca")} error={errors.make}>
              {(field) => <Input {...field} {...bind("make")} maxLength={60} />}
            </FormField>
            <FormField label={t("Modelo")} error={errors.model}>
              {(field) => <Input {...field} {...bind("model")} maxLength={80} />}
            </FormField>
            <FormField label={t("Ano")} error={errors.year}>
              {(field) => <Input {...field} {...bind("year")} type="number" inputMode="numeric" />}
            </FormField>
            <FormField label={t("Placa (opcional)")} error={errors.plate}>
              {(field) => <Input {...field} {...bind("plate")} maxLength={8} className="uppercase" autoComplete="off" />}
            </FormField>
            <FormField label={t("Quilometragem (opcional)")} error={errors.mileage}>
              {(field) => <Input {...field} {...bind("mileage")} type="number" min={0} inputMode="numeric" />}
            </FormField>
          </div>
          {ownership === "customer" && (
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label={t("Nome do cliente")} error={errors.customerName}>
                {(field) => <Input {...field} {...bind("customerName")} maxLength={120} autoComplete="off" />}
              </FormField>
              <FormField label={t("WhatsApp do cliente (opcional)")} error={errors.customerPhone}>
                {(field) => (
                  <Input
                    {...field}
                    {...bind("customerPhone")}
                    type="tel"
                    autoComplete="off"
                    value={formatPhone(values.customerPhone)}
                  />
                )}
              </FormField>
            </div>
          )}
          <FormField label={t("Anotações internas (opcional)")} hint={t("O cliente não vê.")} error={errors.notes}>
            {(field) => <Textarea {...field} {...bind("notes")} rows={3} maxLength={2000} />}
          </FormField>
        </>
      )}
    </FormDialog>
  )
}
