"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { BodyType } from "@/components/car-inspector/body-types"
import type { PieceRef } from "@/components/car-inspector/car-scene"
import { partInfo, partsOf, pieceLabel, positionsOf, systems } from "@/components/car-inspector/parts"
import { localToday } from "@/lib/dates"
import { vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { useI18n } from "@/lib/i18n"

interface Props {
  vehicle: PersonalVehicle
  bodyType: BodyType
  /** Peça já escolhida. Sem ela, o formulário pergunta qual é. */
  piece: PieceRef | null
  onClose: () => void
  onSaved?: (part: string) => void
}

/** Monte só enquanto estiver aberto, para o formulário começar limpo. */
export function MaintenanceDialog({ vehicle, bodyType, piece, onClose, onSaved }: Props) {
  const { t } = useI18n()
  const [part, setPart] = useState(piece?.part ?? "")
  const [position, setPosition] = useState<string>(piece?.position ?? "all")
  const info = partInfo[part]
  const positions = positionsOf(part)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? "").trim()
    const title = text("title")
    if (!info) return void toast.error(t("Escolha a peça."))
    if (!title) return

    const { makeId, modelId, year } = vehicle
    const partPosition = position === "all" ? undefined : position
    vehicleStore.addMaintenance(makeId, modelId, year, {
      part,
      partPosition,
      title,
      date: text("date"),
      mileage: text("mileage") ? Number(text("mileage")) : undefined,
      cost: Number(text("cost")) || 0,
      workshop: text("workshop") || undefined,
      notes: text("notes") || undefined,
    })
    if (text("next")) {
      vehicleStore.addAlert(makeId, modelId, year, {
        title: t("Próxima manutenção: {title}", { title }),
        description: "",
        dueDate: text("next"),
        type: "maintenance",
        part,
        partPosition,
        severity: "attention",
      })
    }
    toast.success(t("Manutenção registrada!"))
    onSaved?.(part)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle>{piece && info ? t("Registrar manutenção: {part}", { part: t(info.label) }) : t("Registrar manutenção")}</DialogTitle>
          <DialogDescription>{t("O serviço entra no histórico da peça e nos gastos do veículo.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4">
          {!piece && (
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="maintenance-part">{t("Peça")}</Label>
              <Select
                value={part}
                onValueChange={(next) => {
                  setPart(next)
                  setPosition("all")
                }}
              >
                <SelectTrigger id="maintenance-part" className="w-full bg-input">
                  <SelectValue placeholder={t("Escolha a peça")} />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {systems.map((system) => (
                    <SelectGroup key={system.id}>
                      <SelectLabel>{t(system.label)}</SelectLabel>
                      {partsOf(system.id, bodyType).map((id) => (
                        <SelectItem key={id} value={id}>
                          {t(partInfo[id].label)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor="maintenance-title">{t("Serviço feito")}</Label>
            <Input
              id="maintenance-title"
              name="title"
              required
              autoFocus={!!piece}
              placeholder={t("Ex: Troca, limpeza ou reparo")}
              className="bg-input"
            />
          </div>
          {positions.length > 0 && (
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="maintenance-position">{t("Posição")}</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger id="maintenance-position" className="w-full bg-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("Todas as posições")}</SelectItem>
                  {positions.map((p) => (
                    <SelectItem key={p} value={p}>
                      {t(pieceLabel(part, p))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maintenance-date">{t("Data")}</Label>
            <Input
              id="maintenance-date"
              name="date"
              type="date"
              required
              defaultValue={localToday()}
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maintenance-cost">{t("Valor (R$)")}</Label>
            <Input
              id="maintenance-cost"
              name="cost"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0,00"
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maintenance-mileage">{t("Quilometragem")}</Label>
            <Input
              id="maintenance-mileage"
              name="mileage"
              type="number"
              min="0"
              inputMode="numeric"
              placeholder={t("Opcional")}
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maintenance-workshop">{t("Oficina")}</Label>
            <Input id="maintenance-workshop" name="workshop" placeholder={t("Opcional")} className="bg-input" />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor="maintenance-notes">{t("Observações")}</Label>
            <Textarea
              id="maintenance-notes"
              name="notes"
              placeholder={t("Marca da peça, garantia, medidas")}
              className="min-h-16 bg-input"
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor="maintenance-next">{t("Próxima manutenção")}</Label>
            <Input
              id="maintenance-next"
              name="next"
              type="date"
              aria-describedby="maintenance-next-help"
              className="bg-input"
            />
            <p id="maintenance-next-help" className="text-xs text-muted-foreground">
              {t("Opcional. Cria um alerta na peça para essa data.")}
            </p>
          </div>
          <Button type="submit" className="col-span-2">
            {t("Registrar manutenção")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
