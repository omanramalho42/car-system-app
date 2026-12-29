"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import type { PersonalVehicle, FuelRecord, Invoice, Note, Alert } from "@/lib/vehicle-store"
import { vehicleStore, usePersonalVehicles, isAlertOverdue } from "@/lib/vehicle-store"
import { formatDate, localToday } from "@/lib/dates"
import { averageConsumption, formatConsumption } from "@/lib/fuel"
import { CarInspector, useAppearance } from "@/components/car-inspector"
import type { PieceRef } from "@/components/car-inspector/car-scene"
import { partInfo, pieceLabel, type Position, type SystemId } from "@/components/car-inspector/parts"
import { MaintenanceDialog } from "@/components/maintenance-dialog"
import { PartDetail, PartIssues, PartList } from "@/components/vehicle-parts"
import { currentMileage, VehicleOverview, type RecordTab } from "@/components/vehicle-overview"
import { VehicleImage } from "@/components/vehicle-image"
import { getListHref } from "@/lib/list-location"
import { VehicleManual } from "@/components/vehicle-manual/vehicle-manual"
import { toast } from "sonner"
import {
  ArrowLeft,
  BookOpen,
  LayoutDashboard,
  Heart,
  StickyNote,
  Bell,
  Fuel,
  FileText,
  Plus,
  Trash2,
  Clock,
  AlertTriangle,
  Settings,
  Car,
  X,
  Pencil,
  Check,
  Wrench,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"

interface VehicleData {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  year: number
}

interface Props {
  vehicleData: VehicleData
  personalVehicle: PersonalVehicle | null
  isPersonal: boolean
}

type TabId = "overview" | "parts" | "manual" | RecordTab

const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

const fuelLabels: Record<string, string> = {
  gasolina: "Gasolina",
  etanol: "Etanol",
  diesel: "Diesel",
  gnv: "GNV",
  eletrico: "Elétrico",
}

export function VehicleViewDetail({ vehicleData, personalVehicle, isPersonal }: Props) {
  const [selected, setSelected] = useState<PieceRef | null>(null)
  const [system, setSystem] = useState<SystemId | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>("overview")
  // Aba cujo formulário deve abrir direto, a partir de uma ação rápida.
  const [creatingIn, setCreatingIn] = useState<RecordTab | null>(null)
  const [addingMaintenance, setAddingMaintenance] = useState(false)
  const [manualQuery, setManualQuery] = useState("")
  const tabListRef = useRef<HTMLDivElement>(null)
  const vehicles = usePersonalVehicles()

  const currentVehicle = isPersonal
    ? vehicles.find(
        (v) =>
          v.makeId === vehicleData.makeId && v.modelId === vehicleData.modelId && v.year === vehicleData.year
      ) || personalVehicle
    : null

  const { makeId, modelId, year, makeName, modelName } = vehicleData
  const name = `${makeName} ${modelName}`
  const appearance = useAppearance(currentVehicle, modelName)

  const handleTogglePersonal = () => {
    if (isPersonal) {
      vehicleStore.removeVehicle(makeId, modelId, year)
      toast.success(`${name} removido dos seus veículos`)
    } else {
      vehicleStore.addVehicle({ makeId, makeName, modelId, modelName, year, vehicleType: "Passenger Car" })
      toast.success(`${name} adicionado aos seus veículos!`)
    }
  }

  const openTab = (tab: TabId) => {
    setCreatingIn(null)
    setActiveTab(tab)
  }

  const startCreating = (tab: RecordTab) => {
    setCreatingIn(tab)
    setActiveTab(tab)
  }

  const openPart = (piece: PieceRef) => {
    setSelected(piece)
    setSystem(partInfo[piece.part]?.system ?? null)
    openTab("parts")
  }

  const searchManualFor = (term: string) => {
    setManualQuery(term)
    openTab("manual")
  }

  const pendingAlerts = currentVehicle?.alerts.filter((a) => !a.completed).length ?? 0
  const mileage = currentVehicle ? currentMileage(currentVehicle) : 0
  const consumption = currentVehicle ? averageConsumption(currentVehicle.fuelRecords) : null

  const allTabs: { id: TabId; label: string; icon: typeof Fuel; hint?: string; count?: number }[] = [
    { id: "overview", label: "Visão geral", icon: LayoutDashboard },
    { id: "parts", label: "Peças", icon: Settings, hint: "Modelo 3D e manutenção" },
    {
      id: "alerts",
      label: "Alertas",
      icon: Bell,
      count: pendingAlerts,
      hint: pendingAlerts > 0 ? undefined : "Nada pendente",
    },
    { id: "fuel", label: "Combustível", icon: Fuel, hint: consumption === null ? undefined : formatConsumption(consumption) },
    { id: "invoices", label: "Notas fiscais", icon: FileText },
    { id: "notes", label: "Anotações", icon: StickyNote },
    { id: "manual", label: "Manual", icon: BookOpen },
  ]
  // Sem o veículo salvo não há registros: só as peças e o manual para explorar.
  const tabs = currentVehicle ? allTabs : allTabs.filter((t) => t.id === "parts" || t.id === "manual")
  const tab = tabs.some((t) => t.id === activeTab) ? activeTab : "parts"

  // No celular, a aba aberta por uma ação rápida pode estar fora da área visível da barra.
  useEffect(() => {
    const list = tabListRef.current
    const active = list?.querySelector<HTMLElement>('[data-state="active"]')
    if (list && active) list.scrollTo({ left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2 })
  }, [tab])

  const quickActions: { label: string; icon: typeof Fuel; onClick: () => void }[] = [
    { label: "Manutenção", icon: Wrench, onClick: () => setAddingMaintenance(true) },
    { label: "Combustível", icon: Fuel, onClick: () => startCreating("fuel") },
    { label: "Nota fiscal", icon: FileText, onClick: () => startCreating("invoices") },
    { label: "Alerta", icon: Bell, onClick: () => startCreating("alerts") },
    { label: "Anotação", icon: StickyNote, onClick: () => startCreating("notes") },
  ]

  const panelClass = "rounded-2xl border border-border bg-card p-4 sm:p-5"
  // A `key` de cada aba muda junto, para o formulário abrir mesmo com a aba já ativa.
  const recordTabProps = (id: RecordTab) => ({
    startOpen: creatingIn === id,
    onFormClose: () => setCreatingIn(null),
  })

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => openTab(value as TabId)}
      className="mx-auto max-w-[1520px] gap-4 px-3 py-4 sm:px-4 lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-6"
    >
      {/* No celular os filhos entram direto na coluna, para a barra de abas ficar presa no topo. */}
      <div className="contents lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-4">
        <header>
          <Button variant="ghost" size="sm" className="-ms-2 mb-2 gap-2 text-muted-foreground" asChild>
            <Link href={currentVehicle ? "/meus-veiculos" : getListHref()}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {currentVehicle ? "Meus veículos" : "Voltar"}
            </Link>
          </Button>
          <h1 className="break-words text-2xl font-bold leading-tight text-foreground lg:text-3xl">{modelName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[makeName, year, mileage > 0 && `${mileage.toLocaleString("pt-BR")} km`].filter(Boolean).join(" · ")}
          </p>
          {!currentVehicle && (
            <Button className="mt-4 h-11 w-full gap-2 sm:w-auto lg:h-auto lg:min-h-10 lg:w-full lg:whitespace-normal" onClick={handleTogglePersonal}>
              <Heart className="h-4 w-4" />
              Adicionar aos meus veículos
            </Button>
          )}
        </header>

        <div className="sticky top-16 z-30 -mx-3 border-b border-border bg-background px-3 sm:-mx-4 sm:px-4 lg:static lg:mx-0 lg:border-0 lg:px-0">
          <TabsList
            ref={tabListRef}
            className="relative h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 [scrollbar-width:none] lg:flex-col lg:items-stretch [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map(({ id, label, icon: TabIcon, hint, count }) => (
              <TabsTrigger
                key={id}
                value={id}
                className="h-12 flex-none gap-2 rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 text-sm text-muted-foreground shadow-none transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-primary lg:h-auto lg:min-h-12 lg:justify-start lg:gap-3 lg:rounded-xl lg:border-b-0 lg:py-2 lg:text-start lg:data-[state=active]:bg-card lg:dark:data-[state=active]:bg-card"
              >
                <TabIcon className="size-5" />
                <span className="lg:flex-1">
                  {label}
                  {hint && <span className="hidden text-xs font-normal text-muted-foreground lg:block">{hint}</span>}
                </span>
                {!!count && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs text-destructive-foreground">
                    {count}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </div>

      <div className="min-w-0">
        {currentVehicle && (
          <TabsContent value="overview" className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="flex min-w-0 flex-col gap-4">
              <CarInspector
                vehicle={currentVehicle}
                name={name}
                appearance={appearance}
                selected={null}
                onSelect={(piece) => piece && openPart(piece)}
              />
              <div role="group" aria-label="Registrar" className="grid grid-cols-5 gap-1 sm:gap-2">
                {quickActions.map(({ label, icon: Icon, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={onClick}
                    className="group flex min-w-0 flex-col items-center gap-2 rounded-xl py-1 text-center text-[11px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:text-sm"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors group-hover:border-primary group-hover:text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    {label}
                  </button>
                ))}
              </div>
              <VehicleOverview
                vehicle={currentVehicle}
                onOpenTab={openTab}
                onCreate={startCreating}
                onOpenPart={(part) => openPart({ part })}
              />
            </div>
            <aside className="flex flex-col gap-4">
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="relative h-44 bg-secondary">
                  {currentVehicle.photos[0] ? (
                    <img src={currentVehicle.photos[0]} alt={name} className="h-full w-full object-cover" crossOrigin="anonymous" />
                  ) : (
                    <VehicleImage makeName={makeName} modelName={modelName} year={year} size="large" showCredit />
                  )}
                </div>
                <div className="p-4">
                  <h2 className="mb-3 font-bold text-foreground">Dados do veículo</h2>
                  <div className="flex flex-col gap-3">
                    <InfoRow label="Fabricante" value={makeName} />
                    <InfoRow label="Modelo" value={modelName} />
                    <InfoRow label="Ano" value={String(year)} />
                    <InfoRow label="Adicionado em" value={formatDate(currentVehicle.addedAt)} />
                  </div>
                  <RemoveVehicleButton name={name} onConfirm={handleTogglePersonal} />
                </div>
              </div>
              <VehiclePhotos vehicle={currentVehicle} />
            </aside>
          </TabsContent>
        )}

        {/* O modelo fica ao lado da peça, para ver os detalhes sem rolar a página. */}
        <TabsContent value="parts" className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-20">
            <CarInspector
              vehicle={currentVehicle}
              name={name}
              appearance={appearance}
              selected={selected}
              onSelect={(piece) => {
                setSelected(piece)
                if (piece) setSystem(partInfo[piece.part].system)
              }}
              system={system}
              onSystemChange={(next) => {
                setSystem(next)
                setSelected(null)
              }}
            />
            {currentVehicle && (
              // No celular, a peça escolhida vem logo abaixo do modelo.
              <div className={selected ? "hidden xl:block" : undefined}>
                <PartIssues vehicle={currentVehicle} onSelect={openPart} />
              </div>
            )}
          </div>
          {selected ? (
            <PartDetail
              key={`${selected.part}-${selected.position ?? ""}`}
              vehicle={currentVehicle}
              bodyType={appearance.bodyType}
              piece={selected}
              onBack={() => setSelected(null)}
              onSearchManual={() => searchManualFor(partInfo[selected.part].label)}
            />
          ) : (
            <PartList
              vehicle={currentVehicle}
              bodyType={appearance.bodyType}
              system={system}
              onSystemChange={setSystem}
              onSelect={(part) => openPart({ part })}
            />
          )}
        </TabsContent>

        <TabsContent value="manual" className={panelClass}>
          <VehicleManual vehicle={vehicleData} query={manualQuery} onQueryChange={setManualQuery} />
        </TabsContent>

        {currentVehicle && (
          <>
            <TabsContent value="alerts" className={panelClass}>
              <AlertsTab key={String(creatingIn === "alerts")} vehicle={currentVehicle} {...recordTabProps("alerts")} />
            </TabsContent>
            <TabsContent value="fuel" className={panelClass}>
              <FuelTab key={String(creatingIn === "fuel")} vehicle={currentVehicle} {...recordTabProps("fuel")} />
            </TabsContent>
            <TabsContent value="invoices" className={panelClass}>
              <InvoicesTab key={String(creatingIn === "invoices")} vehicle={currentVehicle} {...recordTabProps("invoices")} />
            </TabsContent>
            <TabsContent value="notes" className={panelClass}>
              <NotesTab key={String(creatingIn === "notes")} vehicle={currentVehicle} {...recordTabProps("notes")} />
            </TabsContent>
          </>
        )}
      </div>

      {currentVehicle && addingMaintenance && (
        <MaintenanceDialog
          vehicle={currentVehicle}
          bodyType={appearance.bodyType}
          piece={null}
          onClose={() => setAddingMaintenance(false)}
          onSaved={(part) => openPart({ part })}
        />
      )}
    </Tabs>
  )
}

/* ========== Helper Components ========== */

function RemoveVehicleButton({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="-ms-3 mt-3 text-muted-foreground hover:text-destructive">
          <Trash2 className="h-4 w-4" />
          Remover veículo
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle>Remover {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Os alertas, abastecimentos, notas fiscais, manutenções, medições, anotações, fotos (também as do giro 360) e o manual guardado deste veículo serão apagados. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            Remover veículo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function VehiclePhotos({ vehicle }: { vehicle: PersonalVehicle }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold text-foreground">Fotos{vehicle.photos.length > 0 && ` (${vehicle.photos.length})`}</h2>
        <AddPhotoDialog vehicle={vehicle} />
      </div>
      {vehicle.photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">A primeira foto que você adicionar vira a capa do veículo.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {vehicle.photos.map((photo, i) => (
            <div key={photo} className="group relative aspect-square overflow-hidden rounded-lg bg-secondary">
              <img src={photo} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" crossOrigin="anonymous" />
              <button
                aria-label={`Remover foto ${i + 1}`}
                onClick={() => {
                  vehicleStore.removePhoto(vehicle.makeId, vehicle.modelId, vehicle.year, photo)
                  toast.success("Foto removida")
                }}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  )
}

function AddPhotoDialog({ vehicle }: { vehicle: PersonalVehicle }) {
  const [url, setUrl] = useState("")
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs sm:h-7 ">
          <Plus className="h-3 w-3" /> Adicionar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md bg-card">
        <DialogHeader>
          <DialogTitle className="text-foreground">Adicionar Foto</DialogTitle>
          <DialogDescription className="text-muted-foreground">Insira a URL de uma imagem do veículo.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label className="text-foreground">URL da Imagem</Label>
            <Input
              placeholder="https://exemplo.com/foto.jpg"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="bg-input text-foreground"
            />
          </div>
          {url && (
            <div className="overflow-hidden rounded-lg">
              <img
                src={url}
                alt="Preview"
                className="h-40 w-full object-cover"
                crossOrigin="anonymous"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none"
                }}
              />
            </div>
          )}
          <Button
            className="w-full"
            onClick={() => {
              if (!url.trim()) return
              vehicleStore.addPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, url.trim())
              toast.success("Foto adicionada!")
              setUrl("")
              setOpen(false)
            }}
          >
            Adicionar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ========== Tab Panels ========== */

interface RecordTabProps {
  vehicle: PersonalVehicle
  /** Abre já com o formulário de novo registro. */
  startOpen: boolean
  onFormClose: () => void
}

function FuelTab({ vehicle, startOpen, onFormClose }: RecordTabProps) {
  const [open, setOpen] = useState(startOpen)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [liters, setLiters] = useState("")
  const [cost, setCost] = useState("")
  const [odometer, setOdometer] = useState("")
  const [fuelType, setFuelType] = useState("gasolina")
  const [station, setStation] = useState("")
  const [date, setDate] = useState("")

  const resetForm = () => {
    setLiters("")
    setCost("")
    setOdometer("")
    setFuelType("gasolina")
    setStation("")
    setDate("")
    setEditingId(null)
  }

  const handleAdd = () => {
    if (!liters || !cost || !odometer) return
    vehicleStore.addFuelRecord(vehicle.makeId, vehicle.modelId, vehicle.year, {
      date: date || localToday(),
      liters: parseFloat(liters),
      cost: parseFloat(cost),
      odometer: parseFloat(odometer),
      fuelType,
      station: station.trim() || undefined,
    })
    toast.success("Abastecimento registrado!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const handleEdit = () => {
    if (!editingId || !liters || !cost || !odometer) return
    vehicleStore.editFuelRecord(vehicle.makeId, vehicle.modelId, vehicle.year, editingId, {
      date: date || localToday(),
      liters: parseFloat(liters),
      cost: parseFloat(cost),
      odometer: parseFloat(odometer),
      fuelType,
      station: station.trim() || undefined,
    })
    toast.success("Registro atualizado!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const startEdit = (record: FuelRecord) => {
    setEditingId(record.id)
    setLiters(String(record.liters))
    setCost(String(record.cost))
    setOdometer(String(record.odometer))
    setFuelType(record.fuelType)
    setStation(record.station || "")
    setDate(record.date)
    setOpen(true)
  }

  const records = vehicle.fuelRecords || []
  const totalLiters = records.reduce((a, r) => a + r.liters, 0)
  const totalCost = records.reduce((a, r) => a + r.cost, 0)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-bold text-foreground">Controle de Combustível</p>
          {records.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Média: {formatConsumption(averageConsumption(records))} · {totalLiters.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L · {formatCurrency(totalCost)}
            </p>
          )}
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { resetForm(); onFormClose() } }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Registrar
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{editingId ? "Editar Abastecimento" : "Registrar Abastecimento"}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {editingId ? "Altere os dados do abastecimento." : "Preencha os dados do abastecimento."}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto">
              <div className="flex flex-col gap-3 p-0.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Litros</Label>
                    <Input type="number" placeholder="0.00" value={liters} onChange={(e) => setLiters(e.target.value)} className="bg-input text-foreground" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Custo (R$)</Label>
                    <Input type="number" placeholder="0.00" value={cost} onChange={(e) => setCost(e.target.value)} className="bg-input text-foreground" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Odômetro (km)</Label>
                    <Input type="number" placeholder="0" value={odometer} onChange={(e) => setOdometer(e.target.value)} className="bg-input text-foreground" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Tipo</Label>
                    <Select value={fuelType} onValueChange={setFuelType}>
                      <SelectTrigger className="bg-input text-foreground">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gasolina">Gasolina</SelectItem>
                        <SelectItem value="etanol">Etanol</SelectItem>
                        <SelectItem value="diesel">Diesel</SelectItem>
                        <SelectItem value="gnv">GNV</SelectItem>
                        <SelectItem value="eletrico">Elétrico</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Posto</Label>
                    <Input placeholder="Nome do posto" value={station} onChange={(e) => setStation(e.target.value)} className="bg-input text-foreground" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Data</Label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-input text-foreground" />
                  </div>
                </div>
                <Button disabled={!liters || !cost || !odometer} onClick={editingId ? handleEdit : handleAdd} className="w-full">
                  {editingId ? "Salvar Alterações" : "Registrar Abastecimento"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {records.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <Fuel className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-sm text-muted-foreground ">Nenhum abastecimento registrado</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 sm:gap-2">
          {records.slice().reverse().map((record) => (
            <div key={record.id} className="group flex items-center gap-2 rounded-lg bg-secondary p-2.5 sm:gap-3 sm:p-3">
              <Fuel className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground ">
                  {record.liters.toLocaleString("pt-BR")} L · {formatCurrency(record.cost)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {fuelLabels[record.fuelType] ?? record.fuelType} · {record.odometer.toLocaleString("pt-BR")} km{record.station ? ` · ${record.station}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatDate(record.date)}
              </span>
              <div className="flex items-center gap-1 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
                <button aria-label="Editar" onClick={() => startEdit(record)} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary">
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    vehicleStore.removeFuelRecord(vehicle.makeId, vehicle.modelId, vehicle.year, record.id)
                    toast.success("Registro removido")
                  }}
                  aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function InvoicesTab({ vehicle, startOpen, onFormClose }: RecordTabProps) {
  const [open, setOpen] = useState(startOpen)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [cost, setCost] = useState("")
  const [date, setDate] = useState("")
  const [category, setCategory] = useState<string>("repair")
  const [vendor, setVendor] = useState("")

  const categoryLabels: Record<string, string> = {
    fuel: "Combustível",
    repair: "Reparo",
    parts: "Peças",
    insurance: "Seguro",
    inspection: "Inspeção",
    other: "Outro",
  }

  const resetForm = () => {
    setTitle("")
    setDescription("")
    setCost("")
    setDate("")
    setCategory("repair")
    setVendor("")
    setEditingId(null)
  }

  const handleAdd = () => {
    if (!title.trim() || !cost) return
    vehicleStore.addInvoice(vehicle.makeId, vehicle.modelId, vehicle.year, {
      title: title.trim(),
      description: description.trim(),
      cost: parseFloat(cost),
      date: date || localToday(),
      category: category as Invoice["category"],
      vendor: vendor.trim() || undefined,
    })
    toast.success("Nota fiscal adicionada!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const handleEdit = () => {
    if (!editingId || !title.trim() || !cost) return
    vehicleStore.editInvoice(vehicle.makeId, vehicle.modelId, vehicle.year, editingId, {
      title: title.trim(),
      description: description.trim(),
      cost: parseFloat(cost),
      date: date || localToday(),
      category: category as Invoice["category"],
      vendor: vendor.trim() || undefined,
    })
    toast.success("Nota atualizada!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const startEdit = (invoice: Invoice) => {
    setEditingId(invoice.id)
    setTitle(invoice.title)
    setDescription(invoice.description)
    setCost(String(invoice.cost))
    setDate(invoice.date)
    setCategory(invoice.category)
    setVendor(invoice.vendor || "")
    setOpen(true)
  }

  const invoices = vehicle.invoices || []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-bold text-foreground">Notas Fiscais</p>
          {invoices.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Total: {formatCurrency(invoices.reduce((a, i) => a + i.cost, 0))}
            </p>
          )}
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { resetForm(); onFormClose() } }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Adicionar
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{editingId ? "Editar Nota Fiscal" : "Nova Nota Fiscal"}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {editingId ? "Altere os dados da nota fiscal." : "Preencha os dados da nota fiscal."}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto">
              <div className="flex flex-col gap-3 p-0.5">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-foreground">Título</Label>
                  <Input placeholder="Ex: Troca de óleo" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Valor (R$)</Label>
                    <Input type="number" placeholder="0.00" value={cost} onChange={(e) => setCost(e.target.value)} className="bg-input text-foreground" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Categoria</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="bg-input text-foreground">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(categoryLabels).map(([key, label]) => (
                          <SelectItem key={key} value={key}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-foreground">Descrição</Label>
                  <Textarea placeholder="Detalhes..." value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px] bg-input text-foreground" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Fornecedor</Label>
                    <Input placeholder="Nome da oficina" value={vendor} onChange={(e) => setVendor(e.target.value)} className="bg-input text-foreground" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-foreground">Data</Label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-input text-foreground" />
                  </div>
                </div>
                <Button disabled={!title.trim() || !cost} onClick={editingId ? handleEdit : handleAdd} className="w-full">
                  {editingId ? "Salvar Alterações" : "Adicionar Nota Fiscal"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {invoices.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <FileText className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-sm text-muted-foreground ">Nenhuma nota fiscal cadastrada</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 sm:gap-2">
          {invoices.slice().reverse().map((invoice) => (
            <div key={invoice.id} className="group flex items-center gap-2 rounded-lg bg-secondary p-2.5 sm:gap-3 sm:p-3">
              <FileText className="h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground ">{invoice.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {categoryLabels[invoice.category]}{invoice.vendor ? ` - ${invoice.vendor}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-base font-bold text-foreground">
                {formatCurrency(invoice.cost)}
              </span>
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline ">
                {formatDate(invoice.date)}
              </span>
              <div className="flex items-center gap-1 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
                <button aria-label="Editar" onClick={() => startEdit(invoice)} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary">
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    vehicleStore.removeInvoice(vehicle.makeId, vehicle.modelId, vehicle.year, invoice.id)
                    toast.success("Nota removida")
                  }}
                  aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function NotesTab({ vehicle, startOpen, onFormClose }: RecordTabProps) {
  const [open, setOpen] = useState(startOpen)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")

  const generalNotes = vehicle.notes?.filter((n) => !n.part) || []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-base font-bold text-foreground">Anotações Gerais</p>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) onFormClose() }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Nova
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">Nova Anotação</DialogTitle>
              <DialogDescription className="text-muted-foreground">Registre observações gerais sobre o veículo.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Título</Label>
                <Input placeholder="Ex: Barulho no motor" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Descrição</Label>
                <Textarea placeholder="Detalhes..." value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[100px] bg-input text-foreground" />
              </div>
              <Button
                disabled={!title.trim()}
                className="w-full"
                onClick={() => {
                  if (!title.trim()) return
                  vehicleStore.addNote(vehicle.makeId, vehicle.modelId, vehicle.year, {
                    title: title.trim(),
                    content: content.trim(),
                  })
                  toast.success("Anotação adicionada!")
                  setTitle("")
                  setContent("")
                  setOpen(false)
                  onFormClose()
                }}
              >
                Adicionar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {generalNotes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <StickyNote className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-sm text-muted-foreground ">Nenhuma anotação geral</p>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          {generalNotes.map((note) => (
            <EditableGeneralNote key={note.id} note={note} vehicle={vehicle} />
          ))}
        </div>
      )}
    </div>
  )
}

function EditableGeneralNote({ note, vehicle }: { note: Note; vehicle: PersonalVehicle }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)

  const handleSave = () => {
    vehicleStore.editNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id, {
      title: title.trim(),
      content: content.trim(),
    })
    toast.success("Anotação atualizada")
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="rounded-lg border border-primary/30 bg-secondary p-3 sm:p-4">
        <div className="flex flex-col gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-sm text-foreground" />
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[60px] bg-input text-sm text-foreground" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setEditing(false); setTitle(note.title); setContent(note.content) }}>
              Cancelar
            </Button>
            <Button size="sm" className="h-7 gap-1 text-xs" onClick={handleSave}>
              <Check className="h-3 w-3" /> Salvar
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="group rounded-lg border border-border bg-secondary p-3 sm:p-4">
      <div className="flex items-start justify-between">
        <h4 className="text-base font-bold text-foreground">{note.title}</h4>
        <div className="flex items-center gap-1 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
          <button aria-label="Editar" onClick={() => setEditing(true)} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary">
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              vehicleStore.removeNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id)
              toast.success("Removida")
            }}
            aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      {note.content && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{note.content}</p>}
      <p className="mt-2 text-xs text-muted-foreground">
        <Clock className="mr-0.5 inline h-2.5 w-2.5" />
        {formatDate(note.createdAt)}
      </p>
    </div>
  )
}

function AlertsTab({ vehicle, startOpen, onFormClose }: RecordTabProps) {
  const [open, setOpen] = useState(startOpen)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [type, setType] = useState<string>("maintenance")

  const resetForm = () => {
    setTitle("")
    setDescription("")
    setDueDate("")
    setType("maintenance")
    setEditingId(null)
  }

  const alerts = vehicle.alerts || []
  const pending = alerts.filter((a) => !a.completed)
  const completed = alerts.filter((a) => a.completed)

  const handleAdd = () => {
    if (!title.trim() || !dueDate) return
    vehicleStore.addAlert(vehicle.makeId, vehicle.modelId, vehicle.year, {
      title: title.trim(),
      description: description.trim(),
      dueDate,
      type: type as Alert["type"],
    })
    toast.success("Alerta criado!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const handleEdit = () => {
    if (!editingId || !title.trim() || !dueDate) return
    vehicleStore.editAlert(vehicle.makeId, vehicle.modelId, vehicle.year, editingId, {
      title: title.trim(),
      description: description.trim(),
      dueDate,
      type: type as Alert["type"],
    })
    toast.success("Alerta atualizado!")
    resetForm()
    setOpen(false)
    onFormClose()
  }

  const startEdit = (alert: Alert) => {
    setEditingId(alert.id)
    setTitle(alert.title)
    setDescription(alert.description)
    setDueDate(alert.dueDate)
    setType(alert.type)
    setOpen(true)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-bold text-foreground">Alertas e Lembretes</p>
          <p className="text-xs text-muted-foreground ">{pending.length} pendente{pending.length !== 1 ? "s" : ""}</p>
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { resetForm(); onFormClose() } }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Novo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{editingId ? "Editar Alerta" : "Novo Alerta"}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {editingId ? "Altere os dados do alerta." : "Crie um lembrete para manutenção ou inspeção."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Título</Label>
                <Input placeholder="Ex: Trocar óleo" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Descrição</Label>
                <Textarea placeholder="Detalhes..." value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px] bg-input text-foreground" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-foreground">Data Limite</Label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="bg-input text-foreground" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-foreground">Tipo</Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="bg-input text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="maintenance">Manutenção</SelectItem>
                      <SelectItem value="inspection">Inspeção</SelectItem>
                      <SelectItem value="insurance">Seguro</SelectItem>
                      <SelectItem value="other">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button disabled={!title.trim() || !dueDate} className="w-full" onClick={editingId ? handleEdit : handleAdd}>
                {editingId ? "Salvar Alterações" : "Criar Alerta"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <Bell className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-sm text-muted-foreground ">Nenhum alerta cadastrado</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {pending.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ">Pendentes</p>
              {pending.map((alert) => {
                const isOverdue = isAlertOverdue(alert)
                return (
                  <div
                    key={alert.id}
                    className={`group flex items-center gap-2 rounded-lg p-2.5 sm:gap-3 sm:p-3 ${
                      isOverdue ? "border border-destructive/20 bg-destructive/10" : "bg-secondary"
                    }`}
                  >
                    {isOverdue ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                    ) : (
                      <Bell className="h-4 w-4 shrink-0 text-primary" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground ">{alert.title}</p>
                      <p className="text-xs text-muted-foreground ">
                        {alert.part && `${pieceLabel(alert.part, alert.partPosition as Position | undefined)} · `}
                        {isOverdue ? "Atrasado desde" : "Vence em"} {formatDate(alert.dueDate)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 shrink-0 text-xs sm:h-7 "
                      onClick={() => vehicleStore.toggleAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)}
                    >
                      Concluir
                    </Button>
                    <div className="flex items-center gap-1 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
                      <button aria-label="Editar" onClick={() => startEdit(alert)} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          vehicleStore.removeAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                          toast.success("Alerta removido")
                        }}
                        aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {completed.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ">Concluídos</p>
              {completed.map((alert) => (
                <div key={alert.id} className="group flex items-center gap-2 rounded-lg bg-secondary/50 p-2.5 opacity-60 sm:gap-3 sm:p-3">
                  <Check className="h-4 w-4 shrink-0 text-chart-3" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-muted-foreground line-through ">{alert.title}</p>
                  </div>
                  <button
                    onClick={() => {
                      vehicleStore.removeAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                    }}
                    aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
