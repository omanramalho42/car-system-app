"use client"

import { useState } from "react"
import { BellOff, Check, Settings2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { localToday } from "@/lib/dates"
import { useI18n } from "@/lib/i18n"
import { currentOdometer, formatKm, reminderText, type MileageReminder } from "@/lib/mileage"
import { vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { cn } from "@/lib/utils"
import { parseKm } from "./odometer-form"

const dotColor: Record<MileageReminder["status"], string> = {
  overdue: "bg-destructive",
  unknown: "bg-accent",
  soon: "bg-accent",
  "no-odometer": "bg-muted-foreground",
  ok: "bg-primary",
}

type Editing = { mode: "done" | "settings"; reminder: MileageReminder }

export function MileageReminders({ vehicle, reminders }: { vehicle: PersonalVehicle; reminders: MileageReminder[] }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState<Editing | null>(null)

  return (
    <>
      <ul className="flex flex-col gap-2">
        {reminders.map((reminder) => (
          <li
            key={reminder.insight.id}
            className="flex flex-col gap-3 rounded-lg bg-secondary p-3 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {reminder.muted ? (
                <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label={t("Aviso desligado")} />
              ) : (
                <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", dotColor[reminder.status])} />
              )}
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-foreground">{t(reminder.insight.title)}</p>
                <p className="text-sm text-muted-foreground">
                  {reminder.muted ? t("Aviso desligado") : reminderText(reminder)}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-10 flex-1 sm:h-9 sm:flex-none"
                onClick={() => setEditing({ mode: "done", reminder })}
              >
                <Check className="h-4 w-4" />
                {t("Já fiz")}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 text-muted-foreground sm:h-9 sm:w-9"
                aria-label={t("Ajustar aviso: {title}", { title: t(reminder.insight.title) })}
                onClick={() => setEditing({ mode: "settings", reminder })}
              >
                <Settings2 className="h-4 w-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md bg-card">
          {editing?.mode === "done" && (
            <DoneForm vehicle={vehicle} reminder={editing.reminder} onClose={() => setEditing(null)} />
          )}
          {editing?.mode === "settings" && (
            <SettingsForm vehicle={vehicle} reminder={editing.reminder} onClose={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface FormProps {
  vehicle: PersonalVehicle
  reminder: MileageReminder
  onClose: () => void
}

function DoneForm({ vehicle, reminder, onClose }: FormProps) {
  const { t } = useI18n()
  const odometer = currentOdometer(vehicle)
  const [kmText, setKmText] = useState(odometer === null ? "" : String(odometer))
  const [date, setDate] = useState(localToday())
  const km = parseKm(kmText)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (km === null) return
        const { makeId, modelId, year } = vehicle
        vehicleStore.updateService(makeId, modelId, year, reminder.insight.id, {
          lastKm: km,
          lastDate: date || undefined,
        })
        // O carro nao pode ter menos quilometros do que tinha no servico.
        if (odometer === null || km > odometer) vehicleStore.setOdometer(makeId, modelId, year, km)
        toast.success(t("Serviço registrado!"))
        onClose()
      }}
    >
      <DialogHeader>
        <DialogTitle className="text-foreground">{t(reminder.insight.title)}</DialogTitle>
        <DialogDescription className="text-muted-foreground">
          {t("Informe quando foi feito. O próximo aviso conta a partir daí.")}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="service-km" className="text-foreground">{t("Quilometragem")}</Label>
          <Input
            id="service-km"
            inputMode="numeric"
            autoComplete="off"
            value={kmText}
            onChange={(event) => setKmText(event.target.value)}
            className="bg-input text-foreground"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="service-date" className="text-foreground">{t("Data")}</Label>
          <Input
            id="service-date"
            type="date"
            max={localToday()}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="bg-input text-foreground"
          />
        </div>
      </div>
      <Button type="submit" disabled={km === null}>{t("Registrar")}</Button>
    </form>
  )
}

function SettingsForm({ vehicle, reminder, onClose }: FormProps) {
  const { t } = useI18n()
  const [everyText, setEveryText] = useState(String(reminder.everyKm))
  const [active, setActive] = useState(!reminder.muted)
  const every = parseKm(everyText)
  const valid = every !== null && every >= 1000
  const suggested = reminder.insight.everyKm!

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        vehicleStore.updateService(vehicle.makeId, vehicle.modelId, vehicle.year, reminder.insight.id, {
          everyKm: every === suggested ? undefined : every,
          muted: !active,
        })
        toast.success(t("Aviso ajustado!"))
        onClose()
      }}
    >
      <DialogHeader>
        <DialogTitle className="text-foreground">{t("Ajustar aviso")}</DialogTitle>
        <DialogDescription className="text-muted-foreground">
          {t("{title}. A ficha sugere {km}; use o prazo do seu manual se for outro.", {
            title: t(reminder.insight.title),
            km: formatKm(suggested),
          })}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-every" className="text-foreground">{t("Repetir a cada (km)")}</Label>
        <Input
          id="service-every"
          inputMode="numeric"
          autoComplete="off"
          value={everyText}
          onChange={(event) => setEveryText(event.target.value)}
          className="bg-input text-foreground"
        />
        {!valid && <p className="text-sm text-destructive">{t("Use pelo menos {km}.", { km: formatKm(1000) })}</p>}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="service-active" className="text-foreground">{t("Receber este aviso")}</Label>
        <Switch id="service-active" checked={active} onCheckedChange={setActive} />
      </div>
      <Button type="submit" disabled={!valid}>{t("Salvar")}</Button>
    </form>
  )
}
