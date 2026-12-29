"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useI18n } from "@/lib/i18n"
import { currentOdometer, formatKm } from "@/lib/mileage"
import { vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"

export const MAX_KM = 2_000_000

/** Aceita "82.500", "82500" e "82500 km". */
export function parseKm(text: string) {
  const digits = text.replace(/\D/g, "")
  if (!digits) return null
  const km = Number(digits)
  return km <= MAX_KM ? km : null
}

export function OdometerForm({ vehicle }: { vehicle: PersonalVehicle }) {
  const { t } = useI18n()
  const [text, setText] = useState("")
  const current = currentOdometer(vehicle)
  const km = parseKm(text)

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (km === null) return
        vehicleStore.setOdometer(vehicle.makeId, vehicle.modelId, vehicle.year, km)
        toast.success(t("Quilometragem atualizada!"))
        setText("")
      }}
    >
      <div className="flex min-w-40 flex-1 flex-col gap-1.5 sm:max-w-64">
        <Label htmlFor="odometer" className="text-sm text-foreground">
          {t("Quilometragem atual")}
        </Label>
        <Input
          id="odometer"
          inputMode="numeric"
          autoComplete="off"
          placeholder={current === null ? t("Ex: {km}", { km: formatKm(72000) }) : formatKm(current)}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-11 bg-input text-foreground sm:h-10"
        />
      </div>
      <Button type="submit" disabled={km === null} className="h-11 sm:h-10">
        {t("Atualizar")}
      </Button>
    </form>
  )
}
