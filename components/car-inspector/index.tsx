"use client"

import { Component, useEffect, useRef, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { Check, Loader2, Minus, Palette, Pause, Play, Plus, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { vehicleStore, type PersonalVehicle } from "@/lib/vehicle-store"
import { bodyTypes, DEFAULT_PAINT, guessBodyType, paintColors, type BodyType } from "./body-types"
import type { CameraRequest, PieceRef } from "./car-scene"
import { isInternal, partInfo, systems, type SystemId } from "./parts"
import { PhotoSpin } from "./photo-spin"
import { msg, useI18n } from "@/lib/i18n"

const CarScene = dynamic(() => import("./car-scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
})

function SceneLoading() {
  const { t } = useI18n()
  return (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span className="sr-only">{t("Carregando modelo 3D")}</span>
    </div>
  )
}

function SceneFailed() {
  const { t } = useI18n()
  return (
    <p className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
      {t("Este navegador não conseguiu abrir o modelo 3D. Escolha a peça pela lista para inspecionar.")}
    </p>
  )
}

/** Sem WebGL o modelo não abre, mas a lista de peças e os registros continuam funcionando. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <SceneFailed />
  }
}

/** Carroceria e cor: guardadas no veículo salvo ou só nesta visita, para quem está explorando. */
export function useAppearance(vehicle: PersonalVehicle | null, modelName: string) {
  const [local, setLocal] = useState<PersonalVehicle["appearance"]>({})
  const current = vehicle ? vehicle.appearance : local
  return {
    bodyType: current?.bodyType ?? guessBodyType(modelName),
    paint: current?.paint ?? DEFAULT_PAINT,
    update: (next: NonNullable<PersonalVehicle["appearance"]>) =>
      vehicle
        ? vehicleStore.setAppearance(vehicle.makeId, vehicle.modelId, vehicle.year, next)
        : setLocal((previous) => ({ ...previous, ...next })),
  }
}

type Mode = "outside" | "xray" | "photos"

interface Props {
  /** null quando o veículo ainda não foi adicionado. */
  vehicle: PersonalVehicle | null
  name: string
  appearance: ReturnType<typeof useAppearance>
  selected: PieceRef | null
  onSelect: (piece: PieceRef | null) => void
  /** Sistema em destaque. Escolher um sistema interno liga o raio-X. */
  system?: SystemId | null
  onSystemChange?: (system: SystemId | null) => void
  className?: string
}

const legend = [
  { label: msg("Selecionada"), className: "bg-[#1e9be6]" },
  { label: msg("Atenção"), className: "bg-[#f0a51e]" },
  { label: msg("Crítico ou atrasado"), className: "bg-[#e0342b]" },
]

export function CarInspector({
  vehicle,
  name,
  appearance,
  selected,
  onSelect,
  system = null,
  onSystemChange,
  className,
}: Props) {
  const { t } = useI18n()
  const [mode, setMode] = useState<Mode>(() =>
    (selected && isInternal(selected.part)) || (system && system !== "body") ? "xray" : "outside"
  )
  const [hoodOpen, setHoodOpen] = useState(false)
  const [trunkOpen, setTrunkOpen] = useState(false)
  const [cameraRequest, setCameraRequest] = useState<CameraRequest | null>(null)
  const [angle, setAngle] = useState(134)
  const [spinning, setSpinning] = useState(false)
  const pickedInScene = useRef(false)
  const systemBar = useRef<HTMLDivElement>(null)

  const moveCamera = (request: Omit<CameraRequest, "id">) =>
    setCameraRequest((previous) => ({ ...request, id: (previous?.id ?? 0) + 1 }))

  const selectedPart = selected?.part
  useEffect(() => {
    const fromScene = pickedInScene.current
    pickedInScene.current = false
    if (!selectedPart || !partInfo[selectedPart]) return
    if (isInternal(selectedPart)) setMode("xray")
    else setMode((m) => (m === "photos" ? "outside" : m))
    if (!fromScene) {
      setSpinning(false)
      moveCamera({ type: "focus", part: selectedPart })
    }
  }, [selectedPart])

  useEffect(() => {
    if (system) setMode(system === "body" ? "outside" : "xray")
  }, [system])

  // O sistema em destaque pode estar fora da área visível da barra.
  useEffect(() => {
    const bar = systemBar.current
    const active = bar?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (bar && active) bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2 })
  }, [system, mode])

  const handlePick = (piece: PieceRef) => {
    if (selected?.part === piece.part && selected.position === piece.position) return onSelect(null)
    // Trocar só a posição não muda a peça, então o efeito acima não roda.
    pickedInScene.current = piece.part !== selectedPart
    onSelect(piece)
  }

  const modes: { id: Mode; label: string }[] = [
    { id: "outside", label: t("Exterior") },
    { id: "xray", label: t("Raio-X") },
    ...(vehicle ? [{ id: "photos" as const, label: t("Fotos 360") }] : []),
  ]

  return (
    <section
      aria-label={t("Modelo do veículo")}
      className={cn("relative flex flex-col overflow-hidden rounded-2xl border border-border bg-[#0b0c0f]", className)}
    >
      <div className="absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
        <div
          role="group"
          aria-label={t("Modo de visualização")}
          className="flex rounded-full bg-black/60 p-1 ring-1 ring-white/10 backdrop-blur"
        >
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              onClick={() => {
                setMode(item.id)
                if (item.id !== "xray") onSystemChange?.(null)
              }}
              className={cn(
                "h-9 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                mode === item.id ? "bg-white/15 text-white" : "text-white/60 hover:text-white"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {mode !== "photos" && <AppearancePicker appearance={appearance} />}
      </div>

      <div className="h-[340px] sm:h-[440px] lg:h-[500px]">
        {mode === "photos" && vehicle ? (
          <div className="h-full pt-14">
            <PhotoSpin vehicle={vehicle} name={name} />
          </div>
        ) : (
          <SceneBoundary>
            <CarScene
              alerts={vehicle?.alerts ?? []}
              selected={selected}
              bodyType={appearance.bodyType}
              paint={appearance.paint}
              xray={mode === "xray"}
              system={mode === "xray" ? system : null}
              hoodOpen={hoodOpen}
              trunkOpen={trunkOpen}
              onToggleHood={() => setHoodOpen((open) => !open)}
              onToggleTrunk={() => setTrunkOpen((open) => !open)}
              cameraRequest={cameraRequest}
              onPick={handlePick}
              onTurn={setAngle}
              spinning={spinning}
              onSpinStop={() => setSpinning(false)}
            />
          </SceneBoundary>
        )}
      </div>

      {mode !== "photos" && (
        <div className="flex items-center gap-2 border-t border-white/10 p-3">
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={spinning ? t("Parar o giro") : t("Girar sozinho")}
            onClick={() => setSpinning(!spinning)}
          >
            {spinning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <input
            type="range"
            min={0}
            max={359}
            value={angle}
            aria-label={t("Girar o carro")}
            aria-valuetext={t("{angle} graus", { angle })}
            onChange={(e) => {
              const next = Number(e.target.value)
              setSpinning(false)
              setAngle(next)
              moveCamera({ type: "turn", angle: next })
            }}
            className="h-6 min-w-0 flex-1 accent-primary"
          />
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t("Afastar")}
            onClick={() => moveCamera({ type: "zoom", factor: 1.25 })}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t("Aproximar")}
            onClick={() => moveCamera({ type: "zoom", factor: 0.8 })}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label={t("Voltar à visão inicial")}
            onClick={() => moveCamera({ type: "reset" })}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      )}

      {mode === "xray" && onSystemChange && (
        <div
          role="group"
          aria-label={t("Sistema em destaque")}
          ref={systemBar}
          className="relative flex gap-1.5 overflow-x-auto border-t border-white/10 p-3 [scrollbar-width:none]"
        >
          {[{ id: null, label: msg("Todos"), icon: null }, ...systems.filter((s) => s.id !== "body")].map(
            ({ id, label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                aria-pressed={system === id}
                onClick={() => onSystemChange(id)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  system === id ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/70 hover:text-white"
                )}
              >
                {Icon && <Icon className="h-4 w-4" />}
                {t(label)}
              </button>
            )
          )}
        </div>
      )}

      {mode !== "photos" && onSystemChange && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 px-4 py-2.5 text-xs text-muted-foreground">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", item.className)} />
              {t(item.label)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function AppearancePicker({ appearance }: { appearance: Props["appearance"] }) {
  const { t } = useI18n()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 items-center gap-2 rounded-full bg-black/60 px-3.5 text-sm font-medium text-white ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="h-4 w-4 rounded-full ring-1 ring-white/40" style={{ background: appearance.paint }} />
          <span className="hidden sm:inline">{t(bodyTypes[appearance.bodyType].label)}</span>
          <Palette className="h-4 w-4 text-white/60 sm:hidden" />
          <span className="sr-only">{t("Mudar carroceria e cor")}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="mb-2 text-sm font-semibold">{t("Carroceria")}</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(bodyTypes) as BodyType[]).map((type) => (
            <Button
              key={type}
              variant={appearance.bodyType === type ? "default" : "secondary"}
              size="sm"
              aria-pressed={appearance.bodyType === type}
              onClick={() => appearance.update({ bodyType: type })}
            >
              {t(bodyTypes[type].label)}
            </Button>
          ))}
        </div>
        <p className="mb-2 mt-4 text-sm font-semibold">{t("Cor")}</p>
        <div className="flex flex-wrap gap-2">
          {paintColors.map((color) => {
            const active = appearance.paint === color.value
            return (
              <button
                key={color.value}
                type="button"
                aria-label={t(color.label)}
                aria-pressed={active}
                onClick={() => appearance.update({ paint: color.value })}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active && "ring-2 ring-primary"
                )}
                style={{ background: color.value }}
              >
                {active && <Check className="h-4 w-4 text-white mix-blend-difference" />}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
