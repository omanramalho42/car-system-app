"use client"

import { useState } from "react"
import {
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Paperclip,
  Pencil,
  StickyNote,
  Trash2,
  Wrench,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { BodyType } from "@/components/car-inspector/body-types"
import type { PieceRef } from "@/components/car-inspector/car-scene"
import {
  alertLevel,
  alertMatches,
  partInfo,
  partsOf,
  pieceAlertLevel,
  pieceLabel,
  systems,
  type Position,
  type SystemId,
} from "@/components/car-inspector/parts"
import { PieceAlertDialog } from "@/components/car-inspector/piece-alert-dialog"
import { MaintenanceDialog } from "@/components/maintenance-dialog"
import { healthItemOf, VehicleHealth } from "@/components/vehicle-health"
import { formatDate } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { isAlertOverdue, vehicleStore, type Note, type PersonalVehicle } from "@/lib/vehicle-store"
import { useI18n } from "@/lib/i18n"

const levelDot = { attention: "bg-accent", critical: "bg-destructive" }

function recordCount(vehicle: PersonalVehicle, part: string) {
  return (
    vehicle.maintenance.filter((m) => m.part === part).length +
    (vehicle.partPhotos[part]?.length ?? 0) +
    vehicle.notes.filter((n) => n.part === part).length
  )
}

/* ========== Lista de peças ========== */

export function PartList({
  vehicle,
  bodyType,
  system,
  onSystemChange,
  onSelect,
}: {
  vehicle: PersonalVehicle | null
  bodyType: BodyType
  system: SystemId | null
  onSystemChange: (system: SystemId | null) => void
  onSelect: (part: string) => void
}) {
  const { t } = useI18n()
  const alerts = vehicle?.alerts ?? []
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <h2 className="px-4 pb-2 pt-4 font-bold text-foreground">{t("Peças por sistema")}</h2>
      <ul>
        {systems.map(({ id, label, icon: Icon }) => {
          const open = system === id
          const parts = partsOf(id, bodyType)
          const pending = alerts.filter((a) => !a.completed && a.part && partInfo[a.part]?.system === id)
          const critical = pending.some((a) => alertLevel(a) === "critical")
          return (
            <li key={id} className="border-t border-border first:border-t-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => onSystemChange(open ? null : id)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 px-4 text-start text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  open ? "text-primary" : "text-foreground"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="flex-1">{t(label)}</span>
                {pending.length > 0 && (
                  <span
                    aria-label={t("Alertas pendentes: {count}", { count: pending.length })}
                    className={cn(
                      "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                      critical ? "bg-destructive text-destructive-foreground" : "bg-accent text-accent-foreground"
                    )}
                  >
                    {pending.length}
                  </span>
                )}
                <ChevronRight
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    open ? "rotate-90" : "rtl:rotate-180"
                  )}
                />
              </button>
              {open && (
                <ul className="pb-2">
                  {parts.map((part) => {
                    const level = pieceAlertLevel(alerts, part)
                    const records = vehicle ? recordCount(vehicle, part) : 0
                    return (
                      <li key={part}>
                        <button
                          type="button"
                          onClick={() => onSelect(part)}
                          className="flex min-h-11 w-full items-center gap-2 pe-4 ps-12 text-start text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        >
                          <span className="min-w-0 flex-1">{t(partInfo[part].label)}</span>
                          {records > 0 && (
                            <span aria-label={`Registros: ${records}`} className="text-xs tabular-nums">
                              {records}
                            </span>
                          )}
                          {level && (
                            <span
                              role="img"
                              aria-label={t("Alerta pendente")}
                              className={cn("h-2.5 w-2.5 rounded-full", levelDot[level])}
                            />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ========== Peças com ocorrência ========== */

export function PartIssues({ vehicle, onSelect }: { vehicle: PersonalVehicle; onSelect: (piece: PieceRef) => void }) {
  const { t, formatCurrency } = useI18n()
  const issues = vehicle.alerts
    .filter((a) => !a.completed && a.part && partInfo[a.part])
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  if (issues.length === 0) return null

  return (
    <section>
      <h2 className="mb-3 font-bold text-foreground">{t("Peças com ocorrência")}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {issues.map((alert) => {
          const part = alert.part!
          const position = alert.partPosition as Position | undefined
          const photo = vehicle.partPhotos[part]?.[0]
          const Icon = systems.find((s) => s.id === partInfo[part].system)!.icon
          const spent = vehicle.maintenance.filter((m) => m.part === part).reduce((sum, m) => sum + m.cost, 0)
          return (
            <li key={alert.id}>
              <button
                type="button"
                onClick={() => onSelect({ part, position })}
                className="flex h-full w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-start transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-muted-foreground">
                  {photo ? (
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Icon className="h-6 w-6" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2 text-sm font-semibold text-foreground">
                    <span className="flex-1">{t(pieceLabel(part, position))}</span>
                    <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", levelDot[alertLevel(alert)])} />
                  </span>
                  <span className="mt-0.5 block break-words text-sm text-muted-foreground">{alert.title}</span>
                  {spent > 0 && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {t("Já gasto nesta peça: {value}", { value: formatCurrency(spent) })}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ========== Detalhe da peça ========== */

interface PartDetailProps {
  /** null quando o veículo ainda não foi adicionado: mostra só a descrição. */
  vehicle: PersonalVehicle | null
  bodyType: BodyType
  piece: PieceRef
  onBack: () => void
  onSearchManual: () => void
}

/** Monte com `key` da peça, para os formulários começarem limpos. */
export function PartDetail({ vehicle, bodyType, piece, onBack, onSearchManual }: PartDetailProps) {
  const { t } = useI18n()
  const info = partInfo[piece.part]
  const system = systems.find((s) => s.id === info.system)!
  const Icon = system.icon
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4">
      <div>
        <Button variant="ghost" size="sm" className="-ms-2 mb-2 text-muted-foreground" onClick={onBack}>
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          {t("Todas as peças")}
        </Button>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight text-foreground">
              {t(pieceLabel(piece.part, piece.position))}
            </h2>
            <p className="text-sm text-muted-foreground">{t(system.label)}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{info.description}</p>
        <Button variant="link" className="mt-2 h-auto p-0!" onClick={onSearchManual}>
          <BookOpen className="h-4 w-4" />
          {t("Ver no manual")}
        </Button>
      </div>
      {vehicle && <PartRecords vehicle={vehicle} bodyType={bodyType} piece={piece} />}
    </div>
  )
}

function PartRecords({ vehicle, bodyType, piece }: { vehicle: PersonalVehicle; bodyType: BodyType; piece: PieceRef }) {
  const { t, formatCurrency, formatNumber } = useI18n()
  const { part, position } = piece
  const info = partInfo[part]
  const { makeId, modelId, year } = vehicle
  const [dialog, setDialog] = useState<"maintenance" | "alert" | null>(null)
  const [addPhotoOpen, setAddPhotoOpen] = useState(false)
  const [addNoteOpen, setAddNoteOpen] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)
  const [photoUrl, setPhotoUrl] = useState("")
  const [noteTitle, setNoteTitle] = useState("")
  const [noteContent, setNoteContent] = useState("")
  const [attachUrl, setAttachUrl] = useState("")
  const [attachName, setAttachName] = useState("")
  const photos = vehicle.partPhotos[part] ?? []
  const notes = vehicle.notes.filter((n) => n.part === part)
  const alerts = vehicle.alerts.filter((a) => !a.completed && alertMatches(a, part, position))
  const history = vehicle.maintenance.filter((m) => m.part === part).sort((a, b) => b.date.localeCompare(a.date))
  const health = healthItemOf(part)

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Button className="col-span-2" onClick={() => setDialog("maintenance")}>
          <Wrench className="h-4 w-4" />
          {t("Registrar manutenção")}
        </Button>
        <Button variant="secondary" onClick={() => setDialog("alert")}>
          <Bell className="h-4 w-4" />
          {t("Criar alerta")}
        </Button>
        {/* Attach File Dialog */}
        <Dialog open={attachOpen} onOpenChange={setAttachOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary">
              <Paperclip className="h-4 w-4" />
              <span>{t("Anexar")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{t("Anexar arquivo: {part}", { part: t(info.label) })}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {t("Adicione uma referência de arquivo para esta peça (manual, catálogo, ficha técnica).")}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label className="text-foreground">{t("Nome do arquivo")}</Label>
                <Input
                  placeholder={t("Ex: Manual da peça")}
                  value={attachName}
                  onChange={(e) => setAttachName(e.target.value)}
                  className="bg-input text-foreground"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label className="text-foreground">{t("URL do arquivo")}</Label>
                <Input
                  placeholder="https://exemplo.com/documento.pdf"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                  className="bg-input text-foreground"
                />
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  if (!attachName.trim() || !attachUrl.trim()) return
                  vehicleStore.addNote(vehicle.makeId, vehicle.modelId, vehicle.year, {
                    title: `[Anexo] ${attachName.trim()}`,
                    content: attachUrl.trim(),
                    part: part,
                  })
                  toast.success(t("Arquivo anexado!"))
                  setAttachName("")
                  setAttachUrl("")
                  setAttachOpen(false)
                }}
              >
                {t("Anexar Arquivo")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        {/* Add Photo Dialog */}
        <Dialog open={addPhotoOpen} onOpenChange={setAddPhotoOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary">
              <ImagePlus className="h-4 w-4" />
              <span>{t("Foto")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{t("Foto: {part}", { part: t(info.label) })}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {t("Adicione uma foto desta parte do veículo para registro visual.")}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label className="text-foreground">{t("URL da Imagem")}</Label>
                <Input
                  placeholder="https://exemplo.com/foto.jpg"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  className="bg-input text-foreground"
                />
              </div>
              {photoUrl && (
                <div className="overflow-hidden rounded-lg">
                  <img src={photoUrl} alt={t("Prévia")} className="h-36 w-full object-cover" crossOrigin="anonymous" />
                </div>
              )}
              <Button
                className="w-full"
                onClick={() => {
                  if (!photoUrl.trim()) return
                  vehicleStore.addPartPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, part, photoUrl.trim())
                  toast.success(t("Foto adicionada!"))
                  setPhotoUrl("")
                  setAddPhotoOpen(false)
                }}
              >
                {t("Adicionar Foto")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        {/* Add Note Dialog */}
        <Dialog open={addNoteOpen} onOpenChange={setAddNoteOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary">
              <StickyNote className="h-4 w-4" />
              <span>{t("Nota")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{t("Anotação: {part}", { part: t(info.label) })}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {t("Registre observações sobre o estado ou manutenção desta peça.")}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label className="text-foreground">{t("Título")}</Label>
                <Input
                  placeholder={t("Ex: Verificar na próxima revisão")}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="bg-input text-foreground"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label className="text-foreground">{t("Descrição")}</Label>
                <Textarea
                  placeholder={t("Detalhes sobre a observação...")}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="min-h-[80px] bg-input text-foreground"
                />
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  if (!noteTitle.trim()) return
                  vehicleStore.addNote(vehicle.makeId, vehicle.modelId, vehicle.year, {
                    title: noteTitle.trim(),
                    content: noteContent.trim(),
                    part: part,
                  })
                  toast.success(t("Anotação adicionada!"))
                  setNoteTitle("")
                  setNoteContent("")
                  setAddNoteOpen(false)
                }}
              >
                {t("Adicionar Anotação")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {health && <VehicleHealth vehicle={vehicle} only={health} />}

      {alerts.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-foreground">{t("Alertas pendentes")}</h3>
          <ul className="flex flex-col gap-2">
            {alerts.map((alert) => (
              <li key={alert.id} className="rounded-xl bg-secondary p-3">
                <div className="flex items-start gap-2.5">
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", levelDot[alertLevel(alert)])} />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="break-words font-medium text-foreground">{alert.title}</p>
                    <p className="text-muted-foreground">
                      {isAlertOverdue(alert)
                        ? t("Atrasado desde {date}", { date: formatDate(alert.dueDate) })
                        : t("Vence em {date}", { date: formatDate(alert.dueDate) })}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      vehicleStore.removeAlert(makeId, modelId, year, alert.id)
                      toast.success(t("Alerta removido"))
                    }}
                  >
                    {t("Remover")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      vehicleStore.toggleAlert(makeId, modelId, year, alert.id)
                      toast.success(t("Alerta concluído!"))
                    }}
                  >
                    <Check className="h-4 w-4" />
                    {t("Concluir")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-foreground">{t("Histórico de manutenção")}</h3>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("Nenhum serviço registrado nesta peça.")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {history.map((record) => (
              <li key={record.id} className="flex items-start gap-2 py-3 text-sm first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-foreground">{record.title}</p>
                  <p className="text-muted-foreground">
                    {[
                      formatDate(record.date),
                      record.partPosition && t(pieceLabel(part, record.partPosition as Position)),
                      record.mileage && `${formatNumber(record.mileage)} km`,
                      record.workshop,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {record.notes && <p className="mt-1 break-words text-muted-foreground">{record.notes}</p>}
                </div>
                {record.cost > 0 && (
                  <span className="pt-0.5 tabular-nums text-foreground">{formatCurrency(record.cost)}</span>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-1 text-muted-foreground hover:text-destructive"
                  aria-label={t("Remover manutenção: {title}", { title: record.title })}
                  onClick={() => {
                    vehicleStore.removeMaintenance(makeId, modelId, year, record.id)
                    toast.success(t("Manutenção removida"))
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Photos Grid */}
      {photos.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-foreground">{t("Fotos desta peça")}</h4>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {photos.map((photo, i) => (
              <div key={i} className="group relative aspect-square overflow-hidden rounded-lg">
                <img
                  src={photo}
                  alt={`${t(info.label)} ${i + 1}`}
                  className="h-full w-full object-cover"
                  crossOrigin="anonymous"
                />
                <button
                  aria-label={t("Remover foto {number}", { number: i + 1 })}
                  onClick={() => {
                    vehicleStore.removePartPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, part, photo)
                    toast.success(t("Foto removida"))
                  }}
                  className="absolute end-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {notes.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-foreground">{t("Anotações")}</h4>
          <div className="flex flex-col gap-2">
            {notes.map((note) => (
              <EditableNoteItem key={note.id} note={note} vehicle={vehicle} />
            ))}
          </div>
        </div>
      )}

      {dialog === "maintenance" && (
        <MaintenanceDialog vehicle={vehicle} bodyType={bodyType} piece={piece} onClose={() => setDialog(null)} />
      )}
      {dialog === "alert" && <PieceAlertDialog vehicle={vehicle} piece={piece} onClose={() => setDialog(null)} />}
    </>
  )
}

/* ========== Anotações ========== */

function EditableNoteItem({ note, vehicle }: { note: Note; vehicle: PersonalVehicle }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)

  const isAttach = note.title.startsWith("[Anexo]")

  const handleSave = () => {
    vehicleStore.editNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id, {
      title: title.trim(),
      content: content.trim(),
    })
    toast.success(t("Anotação atualizada"))
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="rounded-lg border border-primary/30 bg-secondary p-3">
        <div className="flex flex-col gap-2">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-input text-sm text-foreground"
          />
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[60px] bg-input text-sm text-foreground"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setEditing(false)
                setTitle(note.title)
                setContent(note.content)
              }}
            >
              {t("Cancelar")}
            </Button>
            <Button size="sm" className="h-7 gap-1 text-xs" onClick={handleSave}>
              <Check className="h-3 w-3" /> {t("Salvar")}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="group flex items-start gap-2 rounded-lg bg-secondary p-2.5 sm:p-3">
      {isAttach ? (
        <Paperclip className="mt-0.5 h-3 w-3 shrink-0 text-primary sm:h-3.5 sm:w-3.5" />
      ) : (
        <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground sm:h-3.5 sm:w-3.5" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground ">{note.title}</p>
        {note.content &&
          (isAttach ? (
            <a
              href={note.content}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 block truncate text-xs text-primary underline"
            >
              {note.content}
            </a>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">{note.content}</p>
          ))}
        <p className="mt-1 text-xs text-muted-foreground">{formatDate(note.createdAt)}</p>
      </div>
      <div className="flex items-center transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
        <button
          aria-label={t("Editar")}
          onClick={() => setEditing(true)}
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            vehicleStore.removeNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id)
            toast.success(t("Removido"))
          }}
          aria-label={t("Remover")}
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
