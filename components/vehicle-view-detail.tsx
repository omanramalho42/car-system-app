"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { PersonalVehicle, FuelRecord, Invoice, Note, Alert } from "@/lib/vehicle-store"
import { vehicleStore, usePersonalVehicles, isAlertOverdue } from "@/lib/vehicle-store"
import { formatDate, localToday } from "@/lib/dates"
import { alertDueText, currentOdometer } from "@/lib/mileage"
import { parseKm } from "@/components/vehicle-insights/odometer-form"
import { averageConsumption, formatConsumption } from "@/lib/fuel"
import { CarInspector } from "@/components/car-inspector"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { VehicleOverview, type RecordTab } from "@/components/vehicle-overview"
import { VehicleImage } from "@/components/vehicle-image"
import { getListHref } from "@/lib/list-location"
import { ModelSheet } from "@/components/vehicle-insights/model-sheet"
import { useVehicleDetails } from "@/components/vehicle-insights/use-vehicle-details"
import { VehicleManual } from "@/components/vehicle-manual/vehicle-manual"
import { toast } from "sonner"
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  LayoutDashboard,
  ClipboardList,
  Heart,
  StickyNote,
  Bell,
  Fuel,
  FileText,
  Plus,
  Trash2,
  Clock,
  Eye,
  AlertTriangle,
  CircleDot,
  ImagePlus,
  Settings,
  Shield,
  Lightbulb,
  Square,
  Disc,
  Wind,
  Cog,
  Car,
  X,
  Pencil,
  Check,
  Info,
  Paperclip,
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

const partDescriptions: Record<string, string> = {
  front: "A frente do veículo inclui o para-choque dianteiro, grade e carenagem. Protege o motor e componentes internos contra impactos frontais. Inspecione regularmente por trincas ou desalinhamentos.",
  hood: "O capô protege o compartimento do motor e seus componentes contra água, sujeira e detritos. Verifique regularmente o amortecedor do capô e a trava de segurança.",
  engine: "O motor é o coração do veículo, responsável por converter combustível em energia mecânica. Manutenção regular de óleo, filtros e correia é essencial para a longevidade.",
  headlights: "Os faróis proporcionam visibilidade durante a noite e condições adversas. Verifique regularmente o alinhamento, lâmpadas queimadas e lentes opacas ou amareladas.",
  windshield: "O para-brisa protege contra vento, chuva e detritos. Trincas pequenas podem se expandir rapidamente. Mantenha as palhetas do limpador em bom estado.",
  doors: "As portas fornecem acesso ao veículo e proteção lateral. Verifique fechaduras, dobradiças, vedação de borracha e funcionamento dos vidros elétricos.",
  tires: "Os pneus são o único ponto de contato do veículo com o solo. Calibragem correta, profundidade do sulco e alinhamento são críticos para segurança e economia de combustível.",
  chassis: "O chassi é a estrutura base do veículo. Suporta todos os componentes mecânicos e a carroceria. Inspecione por corrosão, trincas ou danos estruturais.",
  rear: "A traseira inclui para-choque traseiro, lanternas e porta-malas. Verifique as luzes de freio, ré e seta regularmente para garantir visibilidade.",
  mirrors: "Os retrovisores são essenciais para a visibilidade lateral e traseira. Verifique ajuste, trincas no espelho e funcionamento do sistema elétrico de regulagem.",
  bumpers: "Os para-choques absorvem impactos em colisões de baixa velocidade, protegendo a estrutura do veículo. Inspecione por deformações, trincas ou fixação solta.",
  wheels: "As rodas suportam os pneus e transmitem força de tração. Verifique balanceamento, empenamento, trincas e aperto dos parafusos regularmente.",
  trunk: "O porta-malas oferece espaço para carga. Verifique a vedação contra água, funcionamento da trava e estado do estepe e ferramentas de emergência.",
  windows: "Os vidros laterais e traseiro proporcionam visibilidade e proteção. Verifique o funcionamento dos vidros elétricos, vedação e integridade do vidro.",
  roof: "O teto protege a cabine e faz parte da estrutura do veículo. Verifique amassados, corrosão, infiltrações e a vedação do teto solar, se houver.",
}

const carParts = [
  { id: "front", label: "Frente", icon: Car },
  { id: "hood", label: "Capô", icon: Square },
  { id: "engine", label: "Motor", icon: Cog },
  { id: "headlights", label: "Faróis", icon: Lightbulb },
  { id: "windshield", label: "Para-brisa", icon: Wind },
  { id: "doors", label: "Portas", icon: Square },
  { id: "tires", label: "Pneus", icon: Disc },
  { id: "chassis", label: "Chassi", icon: Shield },
  { id: "rear", label: "Traseira", icon: Car },
  { id: "mirrors", label: "Retrovisores", icon: Eye },
  { id: "bumpers", label: "Para-choques", icon: Shield },
  { id: "wheels", label: "Rodas", icon: CircleDot },
  { id: "trunk", label: "Porta-malas", icon: Square },
  { id: "windows", label: "Vidros", icon: Wind },
  { id: "roof", label: "Teto", icon: Car },
]

type TabId = "overview" | "model" | "parts" | "manual" | RecordTab

const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

const fuelLabels: Record<string, string> = {
  gasolina: "Gasolina",
  etanol: "Etanol",
  diesel: "Diesel",
  gnv: "GNV",
  eletrico: "Elétrico",
}

const quickActions: { tab: RecordTab; label: string; icon: typeof Fuel }[] = [
  { tab: "fuel", label: "Abastecimento", icon: Fuel },
  { tab: "invoices", label: "Nota fiscal", icon: FileText },
  { tab: "alerts", label: "Alerta", icon: Bell },
  { tab: "notes", label: "Anotação", icon: StickyNote },
]

export function VehicleViewDetail({ vehicleData, personalVehicle, isPersonal }: Props) {
  const [selectedPart, setSelectedPart] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>("overview")
  // Aba cujo formulário deve abrir direto, a partir de uma ação rápida.
  const [creatingIn, setCreatingIn] = useState<RecordTab | null>(null)
  const [manualQuery, setManualQuery] = useState("")
  const tabListRef = useRef<HTMLDivElement>(null)
  const vehicles = usePersonalVehicles()

  const currentVehicle = isPersonal
    ? vehicles.find(
        (v) =>
          v.makeId === vehicleData.makeId &&
          v.modelId === vehicleData.modelId &&
          v.year === vehicleData.year
      ) || personalVehicle
    : null

  const { makeId, modelId, year, makeName, modelName } = vehicleData
  const router = useRouter()
  const catalog = useVehicleDetails(makeName, modelName, year)
  // Antes de salvar o carro, a versão escolhida vale só nesta visita.
  const [draftVersion, setDraftVersion] = useState<string>()
  const version = currentVehicle ? currentVehicle.version : draftVersion

  const handleVersionChange = (next: string | undefined) => {
    if (currentVehicle) vehicleStore.setVersion(makeId, modelId, year, next)
    else setDraftVersion(next)
  }

  const handleTogglePersonal = () => {
    if (isPersonal) {
      vehicleStore.removeVehicle(makeId, modelId, year)
      toast.success(`${makeName} ${modelName} removido dos seus veículos`)
    } else {
      vehicleStore.addVehicle({
        makeId,
        makeName,
        modelId,
        modelName,
        year,
        vehicleType: "Passenger Car",
        version: draftVersion,
      })
      toast.success(`${makeName} ${modelName} adicionado aos seus veículos!`)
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

  const searchManualFor = (term: string) => {
    setManualQuery(term)
    openTab("manual")
  }

  const pendingAlerts = currentVehicle?.alerts?.filter((a) => !a.completed).length || 0
  const part = carParts.find((p) => p.id === selectedPart)

  const allTabs: { id: TabId; label: string; icon: typeof Fuel; count?: number }[] = [
    { id: "overview", label: "Visão geral", icon: LayoutDashboard },
    { id: "model", label: "Ficha do modelo", icon: ClipboardList },
    { id: "parts", label: "Peças", icon: Settings },
    { id: "manual", label: "Manual", icon: BookOpen },
    { id: "alerts", label: "Alertas", icon: Bell, count: pendingAlerts },
    { id: "fuel", label: "Combustível", icon: Fuel },
    { id: "invoices", label: "Notas fiscais", icon: FileText },
    { id: "notes", label: "Anotações", icon: StickyNote },
  ]
  // Sem o veículo salvo não há registros: só a ficha, as peças e o manual para explorar.
  const tabs = currentVehicle ? allTabs : allTabs.filter((t) => t.id === "model" || t.id === "parts" || t.id === "manual")
  const tab = tabs.some((t) => t.id === activeTab) ? activeTab : "model"

  // No celular, a aba aberta por uma ação rápida pode estar fora da área visível da barra.
  useEffect(() => {
    const list = tabListRef.current
    const active = list?.querySelector<HTMLElement>('[data-state="active"]')
    if (list && active) list.scrollTo({ left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2 })
  }, [tab])

  const panelClass = "rounded-xl border border-border bg-card p-4 sm:p-5"
  // A `key` de cada aba muda junto, para o formulário abrir mesmo com a aba já ativa.
  const recordTabProps = (id: RecordTab) => ({
    startOpen: creatingIn === id,
    onFormClose: () => setCreatingIn(null),
  })

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-4 lg:px-6">
      <Button variant="ghost" size="sm" className="-ml-2 mb-3 gap-2 text-muted-foreground" asChild>
        <Link href={currentVehicle ? "/meus-veiculos" : getListHref()}>
          <ArrowLeft className="h-4 w-4" />
          {currentVehicle ? "Meus veículos" : "Voltar"}
        </Link>
      </Button>

      {/* Identificação do veículo e ações principais */}
      <header className="overflow-hidden rounded-xl border border-border bg-card sm:flex">
        <div className="relative h-40 shrink-0 bg-secondary sm:h-auto sm:min-h-48 sm:w-56 lg:w-72">
          {currentVehicle?.photos[0] ? (
            <img
              src={currentVehicle.photos[0]}
              alt={`${makeName} ${modelName}`}
              className="h-full w-full object-cover sm:max-h-48"
              crossOrigin="anonymous"
            />
          ) : (
            <VehicleImage makeName={makeName} modelName={modelName} year={year} size="large" showCredit />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">
                {makeName} · {year}
              </p>
              <h1 className="mt-0.5 break-words text-2xl font-bold text-foreground lg:text-3xl">{modelName}</h1>
              {currentVehicle?.version && (
                <p className="mt-1 break-words text-sm text-muted-foreground">{currentVehicle.version}</p>
              )}
            </div>
            {currentVehicle && <RemoveVehicleButton name={`${makeName} ${modelName}`} onConfirm={handleTogglePersonal} />}
          </div>
          {currentVehicle ? (
            <div role="group" aria-label="Ações do veículo" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {quickActions.map(({ tab: target, label, icon: Icon }) => (
                <Button
                  key={target}
                  variant="outline"
                  className="h-11 justify-start gap-2 sm:h-10"
                  onClick={() => startCreating(target)}
                >
                  <Icon className="h-4 w-4 text-primary" />
                  {label}
                  <Plus className="ml-auto hidden h-4 w-4 text-muted-foreground sm:block" />
                </Button>
              ))}
              <Button
                variant="outline"
                className="col-span-2 h-11 justify-start gap-2 sm:h-10"
                onClick={() => openTab("manual")}
              >
                <BookOpen className="h-4 w-4 text-primary" />
                Consultar manual
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {catalog.details && (
                <Select
                  value={String(year)}
                  onValueChange={(next) => router.replace(`/veiculos/${makeId}-${modelId}-${next}`)}
                >
                  <SelectTrigger aria-label="Ano do modelo" className="h-11! bg-input text-foreground sm:h-10!">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.details.years.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        Ano {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button className="h-11 gap-2 sm:h-10" onClick={handleTogglePersonal}>
                <Heart className="h-4 w-4" />
                Adicionar aos meus veículos
              </Button>
              <Button variant="outline" className="h-11 gap-2 sm:h-10" onClick={() => openTab("manual")}>
                <BookOpen className="h-4 w-4" />
                Consultar manual
              </Button>
            </div>
          )}
        </div>
      </header>

      <Tabs value={tab} onValueChange={(value) => openTab(value as TabId)} className="mt-4 gap-4">
        <div className="sticky top-16 z-30 -mx-3 border-b border-border bg-background px-3 sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6">
          <TabsList ref={tabListRef} className="h-auto w-full justify-start relative gap-1 overflow-x-auto rounded-none bg-transparent p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map(({ id, label, icon: TabIcon, count }) => (
              <TabsTrigger
                key={id}
                value={id}
                className="h-12 flex-none gap-2 rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 text-sm text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none sm:px-4"
              >
                <TabIcon className="h-4 w-4" />
                {label}
                {!!count && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs text-destructive-foreground">
                    {count}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {currentVehicle && (
          <TabsContent value="overview" className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <VehicleOverview
              vehicle={currentVehicle}
              onOpenTab={openTab}
              onCreate={startCreating}
              onOpenModel={() => openTab("model")}
            />
            <aside className="flex flex-col gap-4">
              <VehiclePhotos vehicle={currentVehicle} />
              <div className="rounded-xl border border-border bg-card p-4">
                <h2 className="mb-3 font-bold text-foreground">Dados do veículo</h2>
                <div className="flex flex-col gap-3">
                  <InfoRow label="Fabricante" value={makeName} />
                  <InfoRow label="Modelo" value={modelName} />
                  <InfoRow label="Ano" value={String(year)} />
                  {version && <InfoRow label="Versão" value={version} />}
                  <InfoRow label="Adicionado em" value={formatDate(currentVehicle.addedAt)} />
                  <InfoRow label="Modificações" value={String(currentVehicle.modifications.length)} />
                </div>
              </div>
            </aside>
          </TabsContent>
        )}

        <TabsContent value="model">
          <ModelSheet
            makeName={makeName}
            modelName={modelName}
            year={year}
            vehicle={currentVehicle}
            catalog={catalog}
            version={version}
            onVersionChange={handleVersionChange}
          />
        </TabsContent>

        {/* O modelo fica ao lado da peça, para ver os detalhes sem rolar a página. */}
        <TabsContent value="parts" className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <CarInspector vehicle={currentVehicle} selectedPart={selectedPart} onSelectPart={setSelectedPart} />
          {!part ? (
            <PartPicker vehicle={currentVehicle} onSelectPart={setSelectedPart} />
          ) : (
            <div className="flex min-w-0 flex-col gap-2">
              <Button variant="ghost" size="sm" className="self-start text-muted-foreground" onClick={() => setSelectedPart(null)}>
                <ChevronLeft className="h-4 w-4" />
                Todas as peças
              </Button>
              {currentVehicle ? (
                <PartDetailPanel
                  key={part.id}
                  part={part}
                  vehicle={currentVehicle}
                  onSearchManual={() => searchManualFor(part.label)}
                />
              ) : (
                <div className="rounded-xl border border-border bg-card p-4">
                  <h2 className="font-bold text-foreground">{part.label}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{partDescriptions[part.id]}</p>
                  <Button variant="outline" className="mt-4 gap-2" onClick={() => searchManualFor(part.label)}>
                    <BookOpen className="h-4 w-4" />
                    Ver no manual
                  </Button>
                </div>
              )}
            </div>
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
      </Tabs>
    </div>
  )
}

/* ========== Helper Components ========== */

function RemoveVehicleButton({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="shrink-0 text-muted-foreground hover:text-destructive">
          <Trash2 className="h-4 w-4" />
          Remover
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle>Remover {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Os alertas, abastecimentos, notas fiscais, fotos, anotações e o manual guardado deste veículo serão apagados. Não dá para desfazer.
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
    <div className="rounded-xl border border-border bg-card p-4">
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

function PartPicker({ vehicle, onSelectPart }: { vehicle: PersonalVehicle | null; onSelectPart: (id: string) => void }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-3 font-bold text-foreground">Todas as peças</h2>
      <div className="grid grid-cols-2 gap-2">
        {carParts.map((part) => {
          const Icon = part.icon
          const records =
            (vehicle?.partPhotos?.[part.id]?.length || 0) + (vehicle?.notes?.filter((n) => n.part === part.id).length || 0)
          const hasAlert = vehicle?.alerts.some((a) => !a.completed && a.part === part.id)
          return (
            <button
              key={part.id}
              type="button"
              onClick={() => onSelectPart(part.id)}
              className="flex min-h-11 items-center gap-2 rounded-lg bg-secondary px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-primary/15"
            >
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{part.label}</span>
              {records > 0 && (
                <span className="text-xs text-muted-foreground" aria-label={`${records} registros`}>
                  {records}
                </span>
              )}
              {hasAlert && <span role="img" aria-label="Alerta pendente" className="h-2 w-2 shrink-0 rounded-full bg-accent" />}
            </button>
          )
        })}
      </div>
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

/* ========== Part Detail Panel ========== */

function PartDetailPanel({
  part,
  vehicle,
  onSearchManual,
}: {
  part: typeof carParts[0]
  vehicle: PersonalVehicle
  onSearchManual: () => void
}) {
  const [addPhotoOpen, setAddPhotoOpen] = useState(false)
  const [addNoteOpen, setAddNoteOpen] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)
  const [photoUrl, setPhotoUrl] = useState("")
  const [noteTitle, setNoteTitle] = useState("")
  const [noteContent, setNoteContent] = useState("")
  const [attachUrl, setAttachUrl] = useState("")
  const [attachName, setAttachName] = useState("")
  const Icon = part.icon
  const photos = vehicle.partPhotos?.[part.id] || []
  const notes = vehicle.notes?.filter((n) => n.part === part.id) || []
  const description = partDescriptions[part.id]

  return (
    <div className="rounded-xl border border-primary/20 bg-card">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3 sm:gap-3 sm:p-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 sm:h-10 sm:w-10">
          <Icon className="h-4 w-4 text-primary sm:h-5 sm:w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-foreground sm:text-base">{part.label}</h3>
          <p className="text-xs text-muted-foreground">{photos.length} {photos.length === 1 ? "foto" : "fotos"} e {notes.length} {notes.length === 1 ? "anotação" : "anotações"}</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2">
          <Button variant="outline" size="sm" className="col-span-3 gap-1.5" onClick={onSearchManual}>
            <BookOpen className="h-3.5 w-3.5" />
            Ver no manual
          </Button>
          {/* Attach File Dialog */}
          <Dialog open={attachOpen} onOpenChange={setAttachOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Paperclip className="h-3.5 w-3.5" />
                <span>Anexar</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Anexar Arquivo - {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Adicione uma referência de arquivo para esta peça (manual, catálogo, ficha técnica).
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Nome do arquivo</Label>
                  <Input
                    placeholder="Ex: Manual da peça"
                    value={attachName}
                    onChange={(e) => setAttachName(e.target.value)}
                    className="bg-input text-foreground"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">URL do arquivo</Label>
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
                      part: part.id,
                    })
                    toast.success("Arquivo anexado!")
                    setAttachName("")
                    setAttachUrl("")
                    setAttachOpen(false)
                  }}
                >
                  Anexar Arquivo
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          {/* Add Photo Dialog */}
          <Dialog open={addPhotoOpen} onOpenChange={setAddPhotoOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Foto</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Foto: {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Adicione uma foto desta parte do veículo para registro visual.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">URL da Imagem</Label>
                  <Input
                    placeholder="https://exemplo.com/foto.jpg"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className="bg-input text-foreground"
                  />
                </div>
                {photoUrl && (
                  <div className="overflow-hidden rounded-lg">
                    <img src={photoUrl} alt="Preview" className="h-36 w-full object-cover" crossOrigin="anonymous" />
                  </div>
                )}
                <Button
                  className="w-full"
                  onClick={() => {
                    if (!photoUrl.trim()) return
                    vehicleStore.addPartPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, part.id, photoUrl.trim())
                    toast.success("Foto adicionada!")
                    setPhotoUrl("")
                    setAddPhotoOpen(false)
                  }}
                >
                  Adicionar Foto
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          {/* Add Note Dialog */}
          <Dialog open={addNoteOpen} onOpenChange={setAddNoteOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <StickyNote className="h-3.5 w-3.5" />
                <span>Nota</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Anotação: {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Registre observações sobre o estado ou manutenção desta peça.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Título</Label>
                  <Input
                    placeholder="Ex: Verificar na próxima revisão"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="bg-input text-foreground"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Descrição</Label>
                  <Textarea
                    placeholder="Detalhes sobre a observação..."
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
                      part: part.id,
                    })
                    toast.success("Anotação adicionada!")
                    setNoteTitle("")
                    setNoteContent("")
                    setAddNoteOpen(false)
                  }}
                >
                  Adicionar Anotação
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        {/* Description */}
        {description && (
          <div className="mb-4 rounded-lg bg-primary/5 p-3">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
            </div>
          </div>
        )}

        {/* Photos Grid */}
        {photos.length > 0 && (
          <div className="mb-4">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fotos desta peça
            </h4>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {photos.map((photo, i) => (
                <div key={i} className="group relative aspect-square overflow-hidden rounded-lg">
                  <img src={photo} alt={`${part.label} ${i + 1}`} className="h-full w-full object-cover" crossOrigin="anonymous" />
                  <button
                    onClick={() => {
                      vehicleStore.removePartPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, part.id, photo)
                      toast.success("Foto removida")
                    }}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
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
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Anotações
            </h4>
            <div className="flex flex-col gap-2">
              {notes.map((note) => (
                <EditableNoteItem
                  key={note.id}
                  note={note}
                  vehicle={vehicle}
                />
              ))}
            </div>
          </div>
        )}

        {photos.length === 0 && notes.length === 0 && (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Nenhum registro para esta peça. Use os botões acima para adicionar fotos, anotações ou anexos.
          </p>
        )}
      </div>
    </div>
  )
}

/* ========== Editable Items ========== */

function EditableNoteItem({ note, vehicle }: { note: Note; vehicle: PersonalVehicle }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)

  const isAttach = note.title.startsWith("[Anexo]")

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
      <div className="rounded-lg border border-primary/30 bg-secondary p-3">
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
    <div className="group flex items-start gap-2 rounded-lg bg-secondary p-2.5 sm:p-3">
      {isAttach ? (
        <Paperclip className="mt-0.5 h-3 w-3 shrink-0 text-primary sm:h-3.5 sm:w-3.5" />
      ) : (
        <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground sm:h-3.5 sm:w-3.5" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground ">{note.title}</p>
        {note.content && (
          isAttach ? (
            <a href={note.content} target="_blank" rel="noopener noreferrer" className="mt-0.5 block truncate text-xs text-primary underline">
              {note.content}
            </a>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">{note.content}</p>
          )
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {formatDate(note.createdAt)}
        </p>
      </div>
      <div className="flex items-center gap-1 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
        <button aria-label="Editar" onClick={() => setEditing(true)} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-primary">
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            vehicleStore.removeNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id)
            toast.success("Removido")
          }}
          aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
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
  const [dueKm, setDueKm] = useState("")
  const [type, setType] = useState<string>("maintenance")

  const resetForm = () => {
    setTitle("")
    setDescription("")
    setDueDate("")
    setDueKm("")
    setType("maintenance")
    setEditingId(null)
  }

  const odometer = currentOdometer(vehicle)
  const alerts = vehicle.alerts || []
  const pending = alerts.filter((a) => !a.completed)
  const completed = alerts.filter((a) => a.completed)

  const handleAdd = () => {
    if (!title.trim() || !dueDate) return
    vehicleStore.addAlert(vehicle.makeId, vehicle.modelId, vehicle.year, {
      title: title.trim(),
      description: description.trim(),
      dueDate,
      dueMileage: parseKm(dueKm) ?? undefined,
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
      dueMileage: parseKm(dueKm) ?? undefined,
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
    setDueKm(alert.dueMileage?.toString() ?? "")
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
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="alert-km" className="text-xs text-foreground">Ou ao chegar em (km), opcional</Label>
                <Input
                  id="alert-km"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ex: 80.000"
                  value={dueKm}
                  onChange={(e) => setDueKm(e.target.value)}
                  className="bg-input text-foreground"
                />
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
                const isOverdue = isAlertOverdue(alert, odometer)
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
                        {alertDueText(alert, odometer)}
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
