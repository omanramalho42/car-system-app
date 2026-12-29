"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { vehicleStore, type Alert, type PersonalVehicle } from "@/lib/vehicle-store"
import { localToday } from "@/lib/dates"
import type { PieceRef } from "./car-scene"
import { partInfo, pieceLabel, positionsOf } from "./parts"
import { useI18n } from "@/lib/i18n"

/** Monte com `key` diferente a cada peça, para o formulário começar limpo. */
export function PieceAlertDialog({
  vehicle,
  piece,
  onClose,
}: {
  vehicle: PersonalVehicle
  piece: PieceRef
  onClose: () => void
}) {
  const { t } = useI18n()
  const info = partInfo[piece.part]
  const positions = positionsOf(piece.part)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [dueDate, setDueDate] = useState(localToday)
  const [position, setPosition] = useState<string>(piece.position ?? "all")
  const [severity, setSeverity] = useState<NonNullable<Alert["severity"]>>("attention")

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !dueDate) return
    vehicleStore.addAlert(vehicle.makeId, vehicle.modelId, vehicle.year, {
      title: title.trim(),
      description: description.trim(),
      dueDate,
      type: "inspection",
      part: piece.part,
      partPosition: position === "all" ? undefined : position,
      severity,
    })
    toast.success(t("Alerta criado na peça!"))
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-card">
        <DialogHeader>
          <DialogTitle className="text-foreground">{t("Novo alerta: {part}", { part: t(info.label) })}</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {t("A peça fica marcada no modelo até você concluir o alerta.")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="piece-alert-title">{t("O que foi encontrado")}</Label>
            <Input
              id="piece-alert-title"
              required
              autoFocus
              placeholder={t("Ex: Desgaste irregular")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="piece-alert-description">{t("Detalhes (opcional)")}</Label>
            <Textarea
              id="piece-alert-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[60px] bg-input"
            />
          </div>
          {positions.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-position">{t("Posição")}</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger id="piece-alert-position" className="w-full bg-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("Todas as posições")}</SelectItem>
                  {positions.map((p) => (
                    <SelectItem key={p} value={p}>
                      {t(pieceLabel(piece.part, p))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-severity">{t("Gravidade")}</Label>
              <Select value={severity} onValueChange={(v) => setSeverity(v as typeof severity)}>
                <SelectTrigger id="piece-alert-severity" className="w-full bg-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="attention">{t("Atenção")}</SelectItem>
                  <SelectItem value="critical">{t("Crítico")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-date">{t("Resolver até")}</Label>
              <Input
                id="piece-alert-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="bg-input"
              />
            </div>
          </div>
          <Button type="submit" className="w-full">
            {t("Criar alerta")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
