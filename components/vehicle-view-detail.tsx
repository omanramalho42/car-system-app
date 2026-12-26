"use client"

import { useState } from "react"
import Link from "next/link"
import type { PersonalVehicle, FuelRecord, Invoice, Note, Alert } from "@/lib/vehicle-store"
import { vehicleStore, usePersonalVehicles, isAlertOverdue, parseDueDate } from "@/lib/vehicle-store"
import { CarInspector } from "@/components/car-inspector"
import { pieceLabel, type Position } from "@/components/car-inspector/parts"
import { toast } from "sonner"
import {
  ArrowLeft,
  Heart,
  HeartOff,
  Camera,
  StickyNote,
  Wrench,
  Bell,
  Fuel,
  FileText,
  Plus,
  Trash2,
  Clock,
  Eye,
  ChevronRight,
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
import { Badge } from "@/components/ui/badge"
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
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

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
  front: "A frente do veiculo inclui o para-choque dianteiro, grade e carenagem. Protege o motor e componentes internos contra impactos frontais. Inspecione regularmente por trincas ou desalinhamentos.",
  hood: "O capo protege o compartimento do motor e seus componentes contra agua, sujeira e detritos. Verifique regularmente o amortecedor do capo e a trava de seguranca.",
  engine: "O motor e o coracao do veiculo, responsavel por converter combustivel em energia mecanica. Manutencao regular de oleo, filtros e correia e essencial para a longevidade.",
  headlights: "Os farois proporcionam visibilidade durante a noite e condicoes adversas. Verifique regularmente o alinhamento, lampadas queimadas e lentes opacas ou amareladas.",
  windshield: "O para-brisa protege contra vento, chuva e detritos. Trincas pequenas podem se expandir rapidamente. Mantenha as palhetas do limpador em bom estado.",
  doors: "As portas fornecem acesso ao veiculo e protecao lateral. Verifique fechaduras, dobradicas, vedacao de borracha e funcionamento dos vidros eletricos.",
  tires: "Os pneus sao o unico ponto de contato do veiculo com o solo. Calibragem correta, profundidade do sulco e alinhamento sao criticos para seguranca e economia de combustivel.",
  chassis: "O chassi e a estrutura base do veiculo. Suporta todos os componentes mecanicos e a carroceria. Inspecione por corrosao, trincas ou danos estruturais.",
  rear: "A traseira inclui para-choque traseiro, lanternas e porta-malas. Verifique as luzes de freio, re e seta regularmente para garantir visibilidade.",
  mirrors: "Os retrovisores sao essenciais para a visibilidade lateral e traseira. Verifique ajuste, trincas no espelho e funcionamento do sistema eletrico de regulagem.",
  bumpers: "Os para-choques absorvem impactos em colisoes de baixa velocidade, protegendo a estrutura do veiculo. Inspecione por deformacoes, trincas ou fixacao solta.",
  wheels: "As rodas suportam os pneus e transmitem forca de tracao. Verifique balanceamento, empenamento, trincas e aperto dos parafusos regularmente.",
  trunk: "O porta-malas oferece espaco para carga. Verifique a vedacao contra agua, funcionamento da trava e estado do estepe e ferramentas de emergencia.",
  windows: "Os vidros laterais e traseiro proporcionam visibilidade e protecao. Verifique o funcionamento dos vidros eletricos, vedacao e integridade do vidro.",
  roof: "O teto protege a cabine e faz parte da estrutura do veiculo. Verifique amassados, corrosao, infiltracoes e a vedacao do teto solar, se houver.",
}

const carParts = [
  { id: "front", label: "Frente", icon: Car },
  { id: "hood", label: "Capo", icon: Square },
  { id: "engine", label: "Motor", icon: Cog },
  { id: "headlights", label: "Farois", icon: Lightbulb },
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

const brandHeroImages: Record<string, string> = {
  toyota: "https://images.unsplash.com/photo-1559416523-140ddc3d238c?w=900&h=500&fit=crop&auto=format",
  honda: "https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=900&h=500&fit=crop&auto=format",
  ford: "https://images.unsplash.com/photo-1551830820-330a71b99659?w=900&h=500&fit=crop&auto=format",
  bmw: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=900&h=500&fit=crop&auto=format",
  "mercedes-benz": "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=900&h=500&fit=crop&auto=format",
  chevrolet: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=900&h=500&fit=crop&auto=format",
  audi: "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=900&h=500&fit=crop&auto=format",
  tesla: "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=900&h=500&fit=crop&auto=format",
  porsche: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=900&h=500&fit=crop&auto=format",
  nissan: "https://images.unsplash.com/photo-1590362891991-f776e747a588?w=900&h=500&fit=crop&auto=format",
  volkswagen: "https://images.unsplash.com/photo-1622659979722-df9b8cf63fa6?w=900&h=500&fit=crop&auto=format",
  default: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900&h=500&fit=crop&auto=format",
}

function getHeroImage(makeName: string) {
  return brandHeroImages[makeName.toLowerCase()] || brandHeroImages.default
}

export function VehicleViewDetail({ vehicleData, personalVehicle, isPersonal }: Props) {
  const [selectedPart, setSelectedPart] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"parts" | "fuel" | "invoices" | "notes" | "alerts">("parts")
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

  const handleTogglePersonal = () => {
    if (isPersonal) {
      vehicleStore.removeVehicle(makeId, modelId, year)
      toast.success(`${makeName} ${modelName} removido dos seus veiculos`)
    } else {
      vehicleStore.addVehicle({
        makeId,
        makeName,
        modelId,
        modelName,
        year,
        vehicleType: "Passenger Car",
      })
      toast.success(`${makeName} ${modelName} adicionado aos seus veiculos!`)
    }
  }

  const totalFuelCost = currentVehicle?.fuelRecords?.reduce((a, r) => a + r.cost, 0) || 0
  const totalInvoiceCost = currentVehicle?.invoices?.reduce((a, i) => a + i.cost, 0) || 0
  const totalParts = currentVehicle
    ? Object.values(currentVehicle.partPhotos || {}).reduce((a, p) => a + p.length, 0)
    : 0
  const pendingAlerts = currentVehicle?.alerts?.filter((a) => !a.completed).length || 0

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 border-b border-border bg-card/80 backdrop-blur-md">
          <div className="mx-auto flex items-center gap-3 px-3 py-2.5 sm:gap-4 sm:px-4 lg:max-w-[1440px] lg:px-6">
            <Link href="/">
              <Button variant="ghost" size="sm" className="gap-1.5 px-2 text-muted-foreground sm:gap-2 sm:px-3">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Voltar</span>
              </Button>
            </Link>
            <Separator orientation="vertical" className="h-5 sm:h-6" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-bold text-foreground sm:text-base lg:text-lg">
                {makeName} {modelName} <span className="text-muted-foreground">{year}</span>
              </h1>
            </div>
            <Button
              variant={isPersonal ? "destructive" : "default"}
              size="sm"
              className="shrink-0 gap-1.5 text-xs sm:gap-2 sm:text-sm"
              onClick={handleTogglePersonal}
            >
              {isPersonal ? (
                <>
                  <HeartOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="hidden sm:inline">Remover</span>
                </>
              ) : (
                <>
                  <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="hidden xs:inline">Meu Veiculo</span>
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="mx-auto px-3 py-4 sm:px-4 sm:py-6 lg:max-w-[1440px] lg:px-6">
          {/* Summary Cards */}
          {isPersonal && (
            <div className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:grid-cols-4 sm:gap-3">
              <SummaryCard
                label="Combustivel"
                value={`R$ ${totalFuelCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                sub={`${currentVehicle?.fuelRecords?.length || 0} registros`}
                color="text-primary"
              />
              <SummaryCard
                label="Notas Fiscais"
                value={`R$ ${totalInvoiceCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                sub={`${currentVehicle?.invoices?.length || 0} notas`}
                color="text-accent"
              />
              <SummaryCard
                label="Fotos"
                value={String(totalParts)}
                sub={`${Object.keys(currentVehicle?.partPhotos || {}).length} partes`}
                color="text-chart-3"
              />
              <SummaryCard
                label="Alertas"
                value={String(pendingAlerts)}
                sub={`${currentVehicle?.alerts?.length || 0} total`}
                color="text-destructive"
              />
            </div>
          )}

          {/* Main Layout */}
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[260px_1fr_300px] lg:gap-6">
            {/* Left Sidebar - Parts Overview */}
            <aside className="order-2 lg:order-1">
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border p-3 sm:p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-foreground sm:text-sm">
                    Pecas do Veiculo
                  </h2>
                  {isPersonal && (
                    <p className="mt-0.5 text-[10px] text-muted-foreground sm:text-xs">
                      Clique para inspecionar cada parte
                    </p>
                  )}
                </div>
                <div className="max-h-[320px] overflow-y-auto lg:max-h-[560px]">
                  {carParts.map((part) => {
                    const Icon = part.icon
                    const photoCount = currentVehicle?.partPhotos?.[part.id]?.length || 0
                    const noteCount = currentVehicle?.notes?.filter((n) => n.part === part.id).length || 0
                    const isSelected = selectedPart === part.id
                    return (
                      <button
                        key={part.id}
                        onClick={() => setSelectedPart(isSelected ? null : part.id)}
                        className={`flex w-full items-center gap-2.5 border-b border-border px-3 py-2.5 text-left transition-colors sm:gap-3 sm:px-4 sm:py-3 ${
                          isSelected
                            ? "bg-primary/10 text-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <Icon className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${isSelected ? "text-primary" : ""}`} />
                        <span className="flex-1 text-xs font-medium sm:text-sm">{part.label}</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3 w-3 shrink-0 text-muted-foreground/50 hover:text-primary" />
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-[260px] bg-popover text-popover-foreground">
                            <p className="text-xs leading-relaxed">{partDescriptions[part.id]}</p>
                          </TooltipContent>
                        </Tooltip>
                        {photoCount > 0 && (
                          <Badge variant="secondary" className="h-4 min-w-4 justify-center px-1 text-[9px] sm:h-5 sm:min-w-5 sm:text-[10px]">
                            {photoCount}
                          </Badge>
                        )}
                        {noteCount > 0 && (
                          <span className="flex h-1.5 w-1.5 rounded-full bg-primary sm:h-2 sm:w-2" />
                        )}
                        <ChevronRight className={`h-3 w-3 shrink-0 transition-transform ${isSelected ? "rotate-90" : ""}`} />
                      </button>
                    )
                  })}
                </div>
              </div>
            </aside>

            {/* Center - Vehicle Image + Part Detail + Tabs */}
            <div className="order-1 flex flex-col gap-4 lg:order-2 lg:gap-6">
              {/* Vehicle Image */}
              <div className="relative overflow-hidden rounded-xl border border-border bg-card">
                <div className="aspect-[16/9] sm:aspect-[2/1] lg:aspect-[16/9]">
                  <img
                    src={getHeroImage(makeName)}
                    alt={`${makeName} ${modelName}`}
                    className="h-full w-full object-cover"
                    crossOrigin="anonymous"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-5">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <Badge className="mb-1.5 bg-primary/90 text-[10px] text-primary-foreground sm:mb-2 sm:text-xs">{year}</Badge>
                      <h2 className="text-lg font-bold text-foreground drop-shadow-lg sm:text-2xl lg:text-3xl">
                        {makeName} {modelName}
                      </h2>
                    </div>
                    {isPersonal && currentVehicle && (
                      <Badge variant="outline" className="shrink-0 border-foreground/20 text-[10px] text-foreground backdrop-blur-sm sm:text-xs">
                        {currentVehicle.vehicleType}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <CarInspector
                vehicle={currentVehicle}
                selectedPart={selectedPart}
                onSelectPart={setSelectedPart}
              />

              {/* Selected Part Detail Dialog */}
              {selectedPart && isPersonal && currentVehicle && (
                <PartDetailPanel
                  part={carParts.find((p) => p.id === selectedPart)!}
                  vehicle={currentVehicle}
                />
              )}

              {selectedPart && !isPersonal && (
                <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center sm:p-8">
                  <Heart className="mx-auto mb-3 h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
                  <p className="text-sm font-medium text-foreground sm:text-base">Adicione este veiculo para gerenciar pecas</p>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    Marque como "Meu Veiculo" para desbloquear fotos, anotacoes e gestao de pecas
                  </p>
                  <Button className="mt-4 gap-2" onClick={handleTogglePersonal}>
                    <Heart className="h-4 w-4" />
                    Adicionar aos Meus Veiculos
                  </Button>
                </div>
              )}

              {/* Tabs */}
              {isPersonal && currentVehicle && (
                <div className="rounded-xl border border-border bg-card">
                  <div className="-mb-px flex overflow-x-auto border-b border-border">
                    {[
                      { id: "parts" as const, label: "Pecas", icon: Settings },
                      { id: "fuel" as const, label: "Combustivel", icon: Fuel },
                      { id: "invoices" as const, label: "Notas Fiscais", icon: FileText },
                      { id: "notes" as const, label: "Anotacoes", icon: StickyNote },
                      { id: "alerts" as const, label: "Alertas", icon: Bell },
                    ].map((tab) => {
                      const TabIcon = tab.icon
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id)}
                          className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:py-3 sm:text-sm ${
                            activeTab === tab.id
                              ? "border-primary bg-primary/5 text-primary"
                              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                          }`}
                        >
                          <TabIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span className="hidden xs:inline sm:inline">{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="p-3 sm:p-4 lg:p-5">
                    {activeTab === "parts" && <PartsOverviewTab vehicle={currentVehicle} />}
                    {activeTab === "fuel" && <FuelTab vehicle={currentVehicle} />}
                    {activeTab === "invoices" && <InvoicesTab vehicle={currentVehicle} />}
                    {activeTab === "notes" && <NotesTab vehicle={currentVehicle} />}
                    {activeTab === "alerts" && <AlertsTab vehicle={currentVehicle} />}
                  </div>
                </div>
              )}
            </div>

            {/* Right Sidebar */}
            <aside className="order-3">
              <div className="flex flex-col gap-4 sm:grid sm:grid-cols-2 lg:flex lg:flex-col lg:gap-6">
                {/* General Information */}
                <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-foreground sm:mb-4 sm:text-sm">
                    Informacoes Gerais
                  </h3>
                  <div className="flex flex-col gap-2.5 sm:gap-3">
                    <InfoRow label="Fabricante" value={makeName} />
                    <InfoRow label="Modelo" value={modelName} />
                    <InfoRow label="Ano" value={String(year)} />
                    <InfoRow label="ID Fabricante" value={String(makeId)} />
                    <InfoRow label="ID Modelo" value={String(modelId)} />
                    {isPersonal && currentVehicle && (
                      <>
                        <Separator />
                        <InfoRow label="Tipo" value={currentVehicle.vehicleType} />
                        <InfoRow
                          label="Adicionado em"
                          value={new Date(currentVehicle.addedAt).toLocaleDateString("pt-BR")}
                        />
                      </>
                    )}
                  </div>
                </div>

                {/* Uploaded Photos */}
                {isPersonal && currentVehicle && (
                  <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between sm:mb-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-foreground sm:text-sm">
                        Fotos ({currentVehicle.photos.length})
                      </h3>
                      <AddPhotoDialog vehicle={currentVehicle} />
                    </div>
                    {currentVehicle.photos.length > 0 ? (
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {currentVehicle.photos.slice(0, 6).map((photo, i) => (
                          <div key={i} className="group relative aspect-square overflow-hidden rounded-lg">
                            <img
                              src={photo}
                              alt={`Foto ${i + 1}`}
                              className="h-full w-full object-cover"
                              crossOrigin="anonymous"
                            />
                            <button
                              onClick={() => {
                                vehicleStore.removePhoto(makeId, modelId, year, photo)
                                toast.success("Foto removida")
                              }}
                              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-6 sm:py-8">
                        <Camera className="h-6 w-6 text-muted-foreground sm:h-8 sm:w-8" />
                        <p className="text-[10px] text-muted-foreground sm:text-xs">Nenhuma foto</p>
                      </div>
                    )}
                    {currentVehicle.photos.length > 6 && (
                      <p className="mt-2 text-center text-[10px] text-muted-foreground sm:text-xs">
                        +{currentVehicle.photos.length - 6} fotos adicionais
                      </p>
                    )}
                  </div>
                )}

                {/* Quick Stats */}
                {isPersonal && currentVehicle && (
                  <div className="rounded-xl border border-border bg-card p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-foreground sm:mb-4 sm:text-sm">
                      Resumo Rapido
                    </h3>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-col sm:gap-3 lg:flex lg:flex-col">
                      <QuickStat icon={Fuel} label="Abastecimentos" value={String(currentVehicle.fuelRecords?.length || 0)} />
                      <QuickStat icon={FileText} label="Notas Fiscais" value={String(currentVehicle.invoices?.length || 0)} />
                      <QuickStat icon={Wrench} label="Modificacoes" value={String(currentVehicle.modifications.length)} />
                      <QuickStat icon={StickyNote} label="Anotacoes" value={String(currentVehicle.notes.length)} />
                      <QuickStat icon={Bell} label="Alertas Ativos" value={String(pendingAlerts)} />
                    </div>
                  </div>
                )}

                {/* Not Personal CTA */}
                {!isPersonal && (
                  <div className="rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4 text-center sm:col-span-2 sm:p-5 lg:col-span-1">
                    <Heart className="mx-auto mb-2 h-6 w-6 text-primary sm:mb-3 sm:h-8 sm:w-8" />
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      Adicione para desbloquear todos os recursos
                    </p>
                    <p className="mb-3 mt-1 text-[10px] text-muted-foreground sm:mb-4 sm:text-xs">
                      Fotos, anotacoes, combustivel, notas fiscais e mais
                    </p>
                    <Button size="sm" className="w-full gap-2" onClick={handleTogglePersonal}>
                      <Heart className="h-4 w-4" />
                      Adicionar aos Meus Veiculos
                    </Button>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

/* ========== Helper Components ========== */

function SummaryCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <p className="text-[10px] text-muted-foreground sm:text-xs">{label}</p>
      <p className={`mt-0.5 text-sm font-bold sm:mt-1 sm:text-lg ${color}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground sm:text-xs">{sub}</p>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-muted-foreground sm:text-xs">{label}</span>
      <span className="text-xs font-medium text-foreground sm:text-sm">{value}</span>
    </div>
  )
}

function QuickStat({ icon: Icon, label, value }: { icon: typeof Fuel; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Icon className="h-3.5 w-3.5 text-muted-foreground sm:h-4 sm:w-4" />
      <span className="flex-1 text-[10px] text-muted-foreground sm:text-sm">{label}</span>
      <span className="text-xs font-bold text-foreground sm:text-sm">{value}</span>
    </div>
  )
}

function AddPhotoDialog({ vehicle }: { vehicle: PersonalVehicle }) {
  const [url, setUrl] = useState("")
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-[10px] sm:h-7 sm:text-xs">
          <Plus className="h-3 w-3" /> Adicionar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md bg-card">
        <DialogHeader>
          <DialogTitle className="text-foreground">Adicionar Foto</DialogTitle>
          <DialogDescription className="text-muted-foreground">Insira a URL de uma imagem do veiculo.</DialogDescription>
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

function PartDetailPanel({ part, vehicle }: { part: typeof carParts[0]; vehicle: PersonalVehicle }) {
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
          <p className="text-[10px] text-muted-foreground sm:text-xs">{photos.length} fotos - {notes.length} anotacoes</p>
        </div>
        <div className="flex gap-1.5">
          {/* Attach File Dialog */}
          <Dialog open={attachOpen} onOpenChange={setAttachOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-[10px] sm:h-8 sm:px-3 sm:text-xs">
                <Paperclip className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Anexar</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Anexar Arquivo - {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Adicione uma referencia de arquivo para esta peca (manual, catalogo, ficha tecnica).
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Nome do arquivo</Label>
                  <Input
                    placeholder="Ex: Manual da peca"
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
              <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-[10px] sm:h-8 sm:px-3 sm:text-xs">
                <ImagePlus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Foto</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Foto: {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Adicione uma foto desta parte do veiculo para registro visual.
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
              <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-[10px] sm:h-8 sm:px-3 sm:text-xs">
                <StickyNote className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Nota</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md bg-card">
              <DialogHeader>
                <DialogTitle className="text-foreground">Anotacao: {part.label}</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Registre observacoes sobre o estado ou manutencao desta peca.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Titulo</Label>
                  <Input
                    placeholder="Ex: Verificar na proxima revisao"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="bg-input text-foreground"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="text-foreground">Descricao</Label>
                  <Textarea
                    placeholder="Detalhes sobre a observacao..."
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
                    toast.success("Anotacao adicionada!")
                    setNoteTitle("")
                    setNoteContent("")
                    setAddNoteOpen(false)
                  }}
                >
                  Adicionar Anotacao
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
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
            </div>
          </div>
        )}

        {/* Photos Grid */}
        {photos.length > 0 && (
          <div className="mb-4">
            <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">
              Fotos desta peca
            </h4>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-5">
              {photos.map((photo, i) => (
                <div key={i} className="group relative aspect-square overflow-hidden rounded-lg">
                  <img src={photo} alt={`${part.label} ${i + 1}`} className="h-full w-full object-cover" crossOrigin="anonymous" />
                  <button
                    onClick={() => {
                      vehicleStore.removePartPhoto(vehicle.makeId, vehicle.modelId, vehicle.year, part.id, photo)
                      toast.success("Foto removida")
                    }}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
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
            <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">
              Anotacoes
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
            Nenhum registro para esta peca. Use os botoes acima para adicionar fotos, anotacoes ou anexos.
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
    toast.success("Anotacao atualizada")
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
        <p className="text-xs font-medium text-foreground sm:text-sm">{note.title}</p>
        {note.content && (
          isAttach ? (
            <a href={note.content} target="_blank" rel="noopener noreferrer" className="mt-0.5 block truncate text-[10px] text-primary underline sm:text-xs">
              {note.content}
            </a>
          ) : (
            <p className="mt-0.5 text-[10px] text-muted-foreground sm:text-xs">{note.content}</p>
          )
        )}
        <p className="mt-1 text-[9px] text-muted-foreground sm:text-[10px]">
          {new Date(note.createdAt).toLocaleDateString("pt-BR")}
        </p>
      </div>
      <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <button onClick={() => setEditing(true)} className="text-muted-foreground hover:text-primary">
          <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </button>
        <button
          onClick={() => {
            vehicleStore.removeNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id)
            toast.success("Removido")
          }}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </button>
      </div>
    </div>
  )
}

/* ========== Tab Panels ========== */

function PartsOverviewTab({ vehicle }: { vehicle: PersonalVehicle }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground sm:text-sm">
        Visao geral de todas as partes do veiculo com fotos e anotacoes registradas.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        {carParts.map((part) => {
          const Icon = part.icon
          const photoCount = vehicle.partPhotos?.[part.id]?.length || 0
          const noteCount = vehicle.notes?.filter((n) => n.part === part.id).length || 0
          const hasData = photoCount > 0 || noteCount > 0
          return (
            <div
              key={part.id}
              className={`flex items-center gap-2.5 rounded-lg border p-2.5 sm:gap-3 sm:p-3 ${
                hasData ? "border-primary/20 bg-primary/5" : "border-border bg-secondary/50"
              }`}
            >
              <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${hasData ? "text-primary" : "text-muted-foreground"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium text-foreground sm:text-sm">{part.label}</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-3 w-3 shrink-0 text-muted-foreground/50 hover:text-primary" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[240px] bg-popover text-popover-foreground">
                      <p className="text-xs leading-relaxed">{partDescriptions[part.id]}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-[10px] text-muted-foreground sm:text-xs">
                  {photoCount} foto{photoCount !== 1 ? "s" : ""} - {noteCount} nota{noteCount !== 1 ? "s" : ""}
                </p>
              </div>
              {hasData && (
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 sm:h-6 sm:w-6">
                  <span className="text-[9px] font-bold text-primary sm:text-[10px]">{photoCount + noteCount}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FuelTab({ vehicle }: { vehicle: PersonalVehicle }) {
  const [open, setOpen] = useState(false)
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
      date: date || new Date().toISOString().split("T")[0],
      liters: parseFloat(liters),
      cost: parseFloat(cost),
      odometer: parseFloat(odometer),
      fuelType,
      station: station.trim() || undefined,
    })
    toast.success("Abastecimento registrado!")
    resetForm()
    setOpen(false)
  }

  const handleEdit = () => {
    if (!editingId || !liters || !cost || !odometer) return
    vehicleStore.editFuelRecord(vehicle.makeId, vehicle.modelId, vehicle.year, editingId, {
      date: date || new Date().toISOString().split("T")[0],
      liters: parseFloat(liters),
      cost: parseFloat(cost),
      odometer: parseFloat(odometer),
      fuelType,
      station: station.trim() || undefined,
    })
    toast.success("Registro atualizado!")
    resetForm()
    setOpen(false)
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
  const avgConsumption =
    records.length >= 2
      ? ((records[records.length - 1]?.odometer - records[0]?.odometer) / totalLiters).toFixed(1)
      : "--"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-foreground sm:text-sm">Controle de Combustivel</p>
          {records.length > 0 && (
            <p className="text-[10px] text-muted-foreground sm:text-xs">
              Media: {avgConsumption} km/L - Total: {totalLiters.toFixed(1)}L - R${" "}
              {totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          )}
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm() }}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-7 gap-1.5 text-xs sm:h-8 sm:text-sm">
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
                    <Label className="text-xs text-foreground">Odometro (km)</Label>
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
                        <SelectItem value="eletrico">Eletrico</SelectItem>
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
                <Button onClick={editingId ? handleEdit : handleAdd} className="w-full">
                  {editingId ? "Salvar Alteracoes" : "Registrar Abastecimento"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {records.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <Fuel className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-xs text-muted-foreground sm:text-sm">Nenhum abastecimento registrado</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 sm:gap-2">
          {records.slice().reverse().map((record) => (
            <div key={record.id} className="group flex items-center gap-2 rounded-lg bg-secondary p-2.5 sm:gap-3 sm:p-3">
              <Fuel className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground sm:text-sm">
                  {record.liters.toFixed(1)}L - R$ {record.cost.toFixed(2)}
                </p>
                <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
                  {record.fuelType} - {record.odometer} km{record.station ? ` - ${record.station}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-[10px] text-muted-foreground sm:text-xs">
                {new Date(record.date).toLocaleDateString("pt-BR")}
              </span>
              <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button onClick={() => startEdit(record)} className="text-muted-foreground hover:text-primary">
                  <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  onClick={() => {
                    vehicleStore.removeFuelRecord(vehicle.makeId, vehicle.modelId, vehicle.year, record.id)
                    toast.success("Registro removido")
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function InvoicesTab({ vehicle }: { vehicle: PersonalVehicle }) {
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [cost, setCost] = useState("")
  const [date, setDate] = useState("")
  const [category, setCategory] = useState<string>("repair")
  const [vendor, setVendor] = useState("")

  const categoryLabels: Record<string, string> = {
    fuel: "Combustivel",
    repair: "Reparo",
    parts: "Pecas",
    insurance: "Seguro",
    inspection: "Inspecao",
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
      date: date || new Date().toISOString().split("T")[0],
      category: category as Invoice["category"],
      vendor: vendor.trim() || undefined,
    })
    toast.success("Nota fiscal adicionada!")
    resetForm()
    setOpen(false)
  }

  const handleEdit = () => {
    if (!editingId || !title.trim() || !cost) return
    vehicleStore.editInvoice(vehicle.makeId, vehicle.modelId, vehicle.year, editingId, {
      title: title.trim(),
      description: description.trim(),
      cost: parseFloat(cost),
      date: date || new Date().toISOString().split("T")[0],
      category: category as Invoice["category"],
      vendor: vendor.trim() || undefined,
    })
    toast.success("Nota atualizada!")
    resetForm()
    setOpen(false)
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
          <p className="text-xs font-bold text-foreground sm:text-sm">Notas Fiscais</p>
          {invoices.length > 0 && (
            <p className="text-[10px] text-muted-foreground sm:text-xs">
              Total: R$ {invoices.reduce((a, i) => a + i.cost, 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </p>
          )}
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm() }}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-7 gap-1.5 text-xs sm:h-8 sm:text-sm">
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
                  <Label className="text-xs text-foreground">Titulo</Label>
                  <Input placeholder="Ex: Troca de oleo" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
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
                  <Label className="text-xs text-foreground">Descricao</Label>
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
                <Button onClick={editingId ? handleEdit : handleAdd} className="w-full">
                  {editingId ? "Salvar Alteracoes" : "Adicionar Nota Fiscal"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {invoices.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <FileText className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-xs text-muted-foreground sm:text-sm">Nenhuma nota fiscal cadastrada</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 sm:gap-2">
          {invoices.slice().reverse().map((invoice) => (
            <div key={invoice.id} className="group flex items-center gap-2 rounded-lg bg-secondary p-2.5 sm:gap-3 sm:p-3">
              <FileText className="h-3.5 w-3.5 shrink-0 text-accent sm:h-4 sm:w-4" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground sm:text-sm">{invoice.title}</p>
                <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
                  {categoryLabels[invoice.category]}{invoice.vendor ? ` - ${invoice.vendor}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-xs font-bold text-foreground sm:text-sm">
                R$ {invoice.cost.toFixed(2)}
              </span>
              <span className="hidden shrink-0 text-[10px] text-muted-foreground sm:inline sm:text-xs">
                {new Date(invoice.date).toLocaleDateString("pt-BR")}
              </span>
              <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button onClick={() => startEdit(invoice)} className="text-muted-foreground hover:text-primary">
                  <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  onClick={() => {
                    vehicleStore.removeInvoice(vehicle.makeId, vehicle.modelId, vehicle.year, invoice.id)
                    toast.success("Nota removida")
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function NotesTab({ vehicle }: { vehicle: PersonalVehicle }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")

  const generalNotes = vehicle.notes?.filter((n) => !n.part) || []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-foreground sm:text-sm">Anotacoes Gerais</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-7 gap-1.5 text-xs sm:h-8 sm:text-sm">
              <Plus className="h-3.5 w-3.5" /> Nova
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">Nova Anotacao</DialogTitle>
              <DialogDescription className="text-muted-foreground">Registre observacoes gerais sobre o veiculo.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Titulo</Label>
                <Input placeholder="Ex: Barulho no motor" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Descricao</Label>
                <Textarea placeholder="Detalhes..." value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[100px] bg-input text-foreground" />
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  if (!title.trim()) return
                  vehicleStore.addNote(vehicle.makeId, vehicle.modelId, vehicle.year, {
                    title: title.trim(),
                    content: content.trim(),
                  })
                  toast.success("Anotacao adicionada!")
                  setTitle("")
                  setContent("")
                  setOpen(false)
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
          <p className="text-xs text-muted-foreground sm:text-sm">Nenhuma anotacao geral</p>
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
    toast.success("Anotacao atualizada")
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
        <h4 className="text-xs font-bold text-foreground sm:text-sm">{note.title}</h4>
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button onClick={() => setEditing(true)} className="text-muted-foreground hover:text-primary">
            <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            onClick={() => {
              vehicleStore.removeNote(vehicle.makeId, vehicle.modelId, vehicle.year, note.id)
              toast.success("Removida")
            }}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
        </div>
      </div>
      {note.content && <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground sm:text-xs">{note.content}</p>}
      <p className="mt-2 text-[9px] text-muted-foreground sm:text-[10px]">
        <Clock className="mr-0.5 inline h-2.5 w-2.5" />
        {new Date(note.createdAt).toLocaleDateString("pt-BR")}
      </p>
    </div>
  )
}

function AlertsTab({ vehicle }: { vehicle: PersonalVehicle }) {
  const [open, setOpen] = useState(false)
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
          <p className="text-xs font-bold text-foreground sm:text-sm">Alertas e Lembretes</p>
          <p className="text-[10px] text-muted-foreground sm:text-xs">{pending.length} pendente{pending.length !== 1 ? "s" : ""}</p>
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm() }}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-7 gap-1.5 text-xs sm:h-8 sm:text-sm">
              <Plus className="h-3.5 w-3.5" /> Novo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">{editingId ? "Editar Alerta" : "Novo Alerta"}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {editingId ? "Altere os dados do alerta." : "Crie um lembrete para manutencao ou inspecao."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Titulo</Label>
                <Input placeholder="Ex: Trocar oleo" value={title} onChange={(e) => setTitle(e.target.value)} className="bg-input text-foreground" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-foreground">Descricao</Label>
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
                      <SelectItem value="maintenance">Manutencao</SelectItem>
                      <SelectItem value="inspection">Inspecao</SelectItem>
                      <SelectItem value="insurance">Seguro</SelectItem>
                      <SelectItem value="other">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button className="w-full" onClick={editingId ? handleEdit : handleAdd}>
                {editingId ? "Salvar Alteracoes" : "Criar Alerta"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-8 sm:py-12">
          <Bell className="h-8 w-8 text-muted-foreground sm:h-10 sm:w-10" />
          <p className="text-xs text-muted-foreground sm:text-sm">Nenhum alerta cadastrado</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {pending.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">Pendentes</p>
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
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive sm:h-4 sm:w-4" />
                    ) : (
                      <Bell className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-foreground sm:text-sm">{alert.title}</p>
                      <p className="text-[10px] text-muted-foreground sm:text-xs">
                        {alert.part && `${pieceLabel(alert.part, alert.partPosition as Position | undefined)} - `}
                        {parseDueDate(alert.dueDate).toLocaleDateString("pt-BR")}
                        {isOverdue && " - Atrasado!"}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 shrink-0 text-[10px] sm:h-7 sm:text-xs"
                      onClick={() => vehicleStore.toggleAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)}
                    >
                      Concluir
                    </Button>
                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button onClick={() => startEdit(alert)} className="text-muted-foreground hover:text-primary">
                        <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          vehicleStore.removeAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                          toast.success("Alerta removido")
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {completed.length > 0 && (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">Concluidos</p>
              {completed.map((alert) => (
                <div key={alert.id} className="group flex items-center gap-2 rounded-lg bg-secondary/50 p-2.5 opacity-60 sm:gap-3 sm:p-3">
                  <Check className="h-3.5 w-3.5 shrink-0 text-chart-3 sm:h-4 sm:w-4" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-muted-foreground line-through sm:text-sm">{alert.title}</p>
                  </div>
                  <button
                    onClick={() => {
                      vehicleStore.removeAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                    }}
                    className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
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
