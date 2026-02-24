"use client"

import { Car, Heart, HeartOff, ExternalLink, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { vehicleStore, usePersonalVehicles } from "@/lib/vehicle-store"
import { toast } from "sonner"
import Link from "next/link"

interface VehicleCardProps {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  year: number
  vehicleType?: string
}

const brandImages: Record<string, string[]> = {
  toyota: [
    "https://images.unsplash.com/photo-1559416523-140ddc3d238c?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=400&h=260&fit=crop&auto=format",
  ],
  honda: [
    "https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1542228262-e6634a6b3a76?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=400&h=260&fit=crop&auto=format",
  ],
  ford: [
    "https://images.unsplash.com/photo-1551830820-330a71b99659?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1612825173281-9a193378527e?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=260&fit=crop&auto=format",
  ],
  bmw: [
    "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1556189250-72ba954cfc2b?w=400&h=260&fit=crop&auto=format",
  ],
  "mercedes-benz": [
    "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=400&h=260&fit=crop&auto=format",
  ],
  chevrolet: [
    "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1571607388263-1044f9ea01dd?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1612544448445-b8232cff3b6c?w=400&h=260&fit=crop&auto=format",
  ],
  audi: [
    "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=400&h=260&fit=crop&auto=format",
  ],
  tesla: [
    "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1536700503339-1e4b06520771?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1571987502227-9231b837d92a?w=400&h=260&fit=crop&auto=format",
  ],
  porsche: [
    "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1580274455191-1c62238ce452?w=400&h=260&fit=crop&auto=format",
  ],
  nissan: [
    "https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1590362891991-f776e747a588?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?w=400&h=260&fit=crop&auto=format",
  ],
  volkswagen: [
    "https://images.unsplash.com/photo-1622659979722-df9b8cf63fa6?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400&h=260&fit=crop&auto=format",
  ],
  hyundai: [
    "https://images.unsplash.com/photo-1629897048514-3dd7414fe72a?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?w=400&h=260&fit=crop&auto=format",
  ],
  default: [
    "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1542362567-b07e54358753?w=400&h=260&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=400&h=260&fit=crop&auto=format",
  ],
}

function getVehicleImage(makeName: string, modelId: number) {
  const key = makeName.toLowerCase()
  const images = brandImages[key] || brandImages.default
  const index = Math.abs(modelId) % images.length
  return images[index]
}

export function VehicleCard({
  makeId,
  makeName,
  modelId,
  modelName,
  year,
  vehicleType,
}: VehicleCardProps) {
  const vehicles = usePersonalVehicles()
  const isPersonal = vehicles.some(
    (v) => v.makeId === makeId && v.modelId === modelId && v.year === year
  )

  const handleTogglePersonal = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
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
        vehicleType: vehicleType || "Passenger Car",
      })
      toast.success(`${makeName} ${modelName} adicionado aos seus veiculos!`)
    }
  }

  const vehicleKey = `${makeId}-${modelId}-${year}`
  const imageUrl = getVehicleImage(makeName, modelId)

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      <Link href={`/veiculos/${vehicleKey}`} className="block">
        <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
          <img
            src={imageUrl}
            alt={`${makeName} ${modelName}`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            crossOrigin="anonymous"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card/90 via-card/20 to-transparent" />
          <div className="absolute right-3 top-3 flex gap-2">
            {isPersonal && (
              <Badge className="bg-primary/90 text-primary-foreground backdrop-blur-sm">
                Meu Veiculo
              </Badge>
            )}
            {vehicleType && (
              <Badge variant="secondary" className="bg-background/80 text-foreground backdrop-blur-sm">
                {vehicleType}
              </Badge>
            )}
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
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
              <span className="hidden min-[480px]:inline">Remover</span>
            </>
          ) : (
            <>
              <Heart className="h-4 w-4" />
              <span className="hidden min-[480px]:inline">Meu Veiculo</span>
            </>
          )}
        </Button>
        <Link href={`/veiculos/${vehicleKey}`}>
          <Button variant="outline" size="sm" className="gap-2">
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">Ver</span>
          </Button>
        </Link>
        {isPersonal && (
          <Link href={`/meus-veiculos/${vehicleKey}`}>
            <Button variant="outline" size="sm" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">Gerenciar</span>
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
