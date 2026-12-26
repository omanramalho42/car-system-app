"use client"

import { Component, useEffect, useRef, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { BellPlus, Check, Loader2, Minus, Plus, RotateCcw, ScanLine, Trash2, Wrench } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { isAlertOverdue, parseDueDate, vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import type { CameraRequest, PieceRef } from "./car-scene"
import { alertLevel, alertMatches, partInfo, pieceLabel, type Position } from "./parts"
import { PieceAlertDialog } from "./piece-alert-dialog"

const CarScene = dynamic(() => import("./car-scene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span className="sr-only">Carregando modelo 3D</span>
    </div>
  ),
})

/** Sem WebGL o modelo não abre, mas a lista de peças e os alertas continuam funcionando. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <p className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
        Este navegador não conseguiu abrir o modelo 3D. Escolha a peça pela lista para inspecionar.
      </p>
    )
  }
}

interface Props {
  /** null quando o veículo ainda não foi adicionado: dá para explorar, mas não criar alertas. */
  vehicle: PersonalVehicle | null
  selectedPart: string | null
  onSelectPart: (part: string | null) => void
}

const legend = [
  { label: "Selecionada", className: "bg-[#1e9be6]" },
  { label: "Atenção", className: "bg-[#f0a51e]" },
  { label: "Crítico ou atrasado", className: "bg-[#e0342b]" },
]

export function CarInspector({ vehicle, selectedPart, onSelectPart }: Props) {
  const [picked, setPicked] = useState<PieceRef | null>(null)
  const [xray, setXray] = useState(false)
  const [hoodOpen, setHoodOpen] = useState(false)
  const [cameraRequest, setCameraRequest] = useState<CameraRequest | null>(null)
  const [creating, setCreating] = useState(false)
  const pickedInScene = useRef(false)

  // A posição só vale enquanto a peça clicada no modelo ainda é a selecionada na tela.
  const position: Position | undefined = picked?.part === selectedPart ? picked?.position : undefined
  const selected = selectedPart && partInfo[selectedPart] ? { part: selectedPart, position } : null

  const moveCamera = (request: Omit<CameraRequest, "id">) =>
    setCameraRequest((previous) => ({ ...request, id: (previous?.id ?? 0) + 1 }))

  useEffect(() => {
    const fromScene = pickedInScene.current
    pickedInScene.current = false
    if (!selectedPart) return
    if (selectedPart === "engine") setHoodOpen(true)
    if (!fromScene) {
      setPicked(null)
      moveCamera({ type: "focus", part: selectedPart })
    }
  }, [selectedPart])

  const handlePick = (piece: PieceRef) => {
    if (selected?.part === piece.part && selected.position === piece.position) {
      setPicked(null)
      onSelectPart(null)
      return
    }
    // Trocar só a posição não muda selectedPart, então o efeito acima não roda.
    pickedInScene.current = piece.part !== selectedPart
    setPicked(piece)
    onSelectPart(piece.part)
  }

  const alerts = vehicle?.alerts ?? []
  const pieceAlerts = selected
    ? alerts.filter((a) => !a.completed && alertMatches(a, selected.part, selected.position))
    : []

  return (
    <section aria-label="Inspeção de peças em 3D" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3 sm:px-4">
        <h3 className="mr-auto w-full text-sm font-bold text-foreground sm:w-auto">Inspeção de peças</h3>
        <Button
          variant={xray ? "default" : "outline"}
          size="sm"
          aria-pressed={xray}
          onClick={() => setXray(!xray)}
        >
          <ScanLine className="h-4 w-4" />
          Raio-X
        </Button>
        <Button
          variant={hoodOpen ? "default" : "outline"}
          size="sm"
          aria-pressed={hoodOpen}
          onClick={() => setHoodOpen(!hoodOpen)}
        >
          <Wrench className="h-4 w-4" />
          {hoodOpen ? "Fechar capô" : "Abrir capô"}
        </Button>
      </div>

      <div className="relative h-[300px] bg-[radial-gradient(ellipse_at_50%_70%,oklch(0.42_0.01_240),oklch(0.17_0_0)_72%)] sm:h-[400px] lg:h-[460px]">
        <SceneBoundary>
          <CarScene
            alerts={alerts}
            selected={selected}
            xray={xray}
            hoodOpen={hoodOpen}
            cameraRequest={cameraRequest}
            onPick={handlePick}
          />
        </SceneBoundary>
        <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
          <Button variant="secondary" size="icon-sm" aria-label="Aproximar" onClick={() => moveCamera({ type: "zoom", factor: 0.8 })}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="icon-sm" aria-label="Afastar" onClick={() => moveCamera({ type: "zoom", factor: 1.25 })}>
            <Minus className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="icon-sm" aria-label="Voltar à visão inicial" onClick={() => moveCamera({ type: "reset" })}>
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-3 py-2 text-xs text-muted-foreground sm:px-4">
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-full", item.className)} />
            {item.label}
          </li>
        ))}
      </ul>

      <div className="border-t border-border p-3 sm:p-4" aria-live="polite">
        {!selected ? (
          <p className="text-sm text-muted-foreground">
            Arraste para girar o carro e toque em uma peça para inspecionar.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">{pieceLabel(selected.part, selected.position)}</p>
              {vehicle && (
                <Button size="sm" onClick={() => setCreating(true)}>
                  <BellPlus className="h-4 w-4" />
                  Criar alerta
                </Button>
              )}
            </div>
            {!vehicle ? (
              <p className="text-sm text-muted-foreground">Adicione aos seus veículos para criar alertas nesta peça.</p>
            ) : pieceAlerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum alerta pendente nesta peça.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {pieceAlerts.map((alert) => (
                  <li key={alert.id} className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full",
                        alertLevel(alert) === "critical" ? "bg-[#e0342b]" : "bg-[#f0a51e]"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{alert.title}</p>
                      {alert.description && <p className="text-xs text-muted-foreground">{alert.description}</p>}
                      <p className="text-xs text-muted-foreground">
                        {pieceLabel(selected.part, alert.partPosition as Position | undefined)}, até{" "}
                        {parseDueDate(alert.dueDate).toLocaleDateString("pt-BR")}
                        {isAlertOverdue(alert) && " (atrasado)"}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        vehicleStore.toggleAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                        toast.success("Alerta concluído!")
                      }}
                    >
                      <Check className="h-4 w-4" />
                      Concluir
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remover alerta ${alert.title}`}
                      onClick={() => {
                        vehicleStore.removeAlert(vehicle.makeId, vehicle.modelId, vehicle.year, alert.id)
                        toast.success("Alerta removido")
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {vehicle && selected && creating && (
        <PieceAlertDialog vehicle={vehicle} piece={selected} onClose={() => setCreating(false)} />
      )}
    </section>
  )
}
