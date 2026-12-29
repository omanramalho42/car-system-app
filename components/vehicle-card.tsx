"use client"

import { Heart, HeartOff, ExternalLink, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { VehicleImage } from "@/components/vehicle-image"
import { vehicleStore, usePersonalVehicles } from "@/lib/vehicle-store"
import { toast } from "sonner"
import Link from "next/link"
import { useI18n } from "@/lib/i18n"
import { vehicleTypeLabel } from "@/lib/vehicle-types"

interface VehicleCardProps {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  year: number
  vehicleType?: string
}

export function VehicleCard({
  makeId,
  makeName,
  modelId,
  modelName,
  year,
  vehicleType,
}: VehicleCardProps) {
  const { t } = useI18n()
  const vehicles = usePersonalVehicles()
  const isPersonal = vehicles.some(
    (v) => v.makeId === makeId && v.modelId === modelId && v.year === year
  )

  const handleTogglePersonal = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isPersonal) {
      vehicleStore.removeVehicle(makeId, modelId, year)
      toast.success(t("{name} removido dos seus veículos", { name: `${makeName} ${modelName}` }))
    } else {
      vehicleStore.addVehicle({
        makeId,
        makeName,
        modelId,
        modelName,
        year,
        vehicleType: vehicleType || "Passenger Car",
      })
      toast.success(t("{name} adicionado aos seus veículos!", { name: `${makeName} ${modelName}` }))
    }
  }

  const vehicleKey = `${makeId}-${modelId}-${year}`

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      <Link href={`/veiculos/${vehicleKey}`} className="block">
        <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
          <VehicleImage
            makeName={makeName}
            modelName={modelName}
            year={year}
            className="transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card/90 via-card/20 to-transparent" />
          <div className="absolute end-3 top-3 flex gap-2">
            {isPersonal && (
              <Badge className="bg-primary/90 text-primary-foreground backdrop-blur-sm">
                {t("Meu Veículo")}
              </Badge>
            )}
            {vehicleType && (
              <Badge variant="secondary" className="bg-background/80 text-foreground backdrop-blur-sm">
                {t(vehicleTypeLabel(vehicleType))}
              </Badge>
            )}
          </div>
          <div className="absolute bottom-3 start-3 end-3 flex items-end justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-foreground/70">
                {makeName}
              </p>
              <h3 className="text-lg font-bold leading-tight text-foreground drop-shadow-sm">{modelName}</h3>
            </div>
            <Badge className="bg-primary text-primary-foreground">{year}</Badge>
          </div>
        </div>
      </Link>

      <div className="flex items-center gap-2 p-3">
        <Button
          variant={isPersonal ? "destructive" : "default"}
          size="sm"
          className="flex-1 gap-2"
          onClick={handleTogglePersonal}
        >
          {isPersonal ? (
            <>
              <HeartOff className="h-4 w-4" />
              <span className="hidden min-[480px]:inline">{t("Remover")}</span>
            </>
          ) : (
            <>
              <Heart className="h-4 w-4" />
              <span className="hidden min-[480px]:inline">{t("Meu Veículo")}</span>
            </>
          )}
        </Button>
        <Link href={`/veiculos/${vehicleKey}`}>
          <Button variant="outline" size="sm" className="gap-2">
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">{t("Ver")}</span>
          </Button>
        </Link>
        {isPersonal && (
          <Link href={`/meus-veiculos/${vehicleKey}`}>
            <Button variant="outline" size="sm" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">{t("Gerenciar")}</span>
            </Button>
          </Link>
        )}
      </div>
    </div>
  )
}

export function VehicleCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="aspect-[16/10] animate-pulse bg-secondary" />
      <div className="flex gap-2 p-3">
        <div className="h-9 flex-1 animate-pulse rounded-lg bg-secondary" />
        <div className="h-9 w-16 animate-pulse rounded-lg bg-secondary" />
      </div>
    </div>
  )
}
