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
import type { PieceRef } from "./car-scene"
import { partInfo, positionLabel } from "./parts"

function localToday() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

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
  const info = partInfo[piece.part]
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
    toast.success("Alerta criado na peça!")
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-card">
        <DialogHeader>
          <DialogTitle className="text-foreground">Novo alerta: {info.label}</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            A peça fica marcada no modelo até você concluir o alerta.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="piece-alert-title">O que foi encontrado</Label>
            <Input
              id="piece-alert-title"
              required
              autoFocus
              placeholder="Ex: Desgaste irregular"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="piece-alert-description">Detalhes (opcional)</Label>
            <Textarea
              id="piece-alert-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[60px] bg-input"
            />
          </div>
          {info.positions && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-position">Posição</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger id="piece-alert-position" className="w-full bg-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as posições</SelectItem>
                  {info.positions.map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className="block first-letter:uppercase">{positionLabel(piece.part, p)}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-severity">Gravidade</Label>
              <Select value={severity} onValueChange={(v) => setSeverity(v as typeof severity)}>
                <SelectTrigger id="piece-alert-severity" className="w-full bg-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="attention">Atenção</SelectItem>
                  <SelectItem value="critical">Crítico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-alert-date">Resolver até</Label>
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
            Criar alerta
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
