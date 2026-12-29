"use client"

import { useEffect, useState } from "react"
import { Car } from "lucide-react"
import { cn } from "@/lib/utils"
import { loadVehiclePhoto, vehiclePhotoKey, type VehiclePhoto } from "@/lib/vehicle-photo"
import { useI18n } from "@/lib/i18n"

interface VehicleImageProps {
  makeName: string
  modelName: string
  year: number
  size?: "card" | "large"
  showCredit?: boolean
  className?: string
}

/** Fills its (relative) parent with a real photo of the vehicle. */
export function VehicleImage({
  makeName,
  modelName,
  year,
  size = "card",
  showCredit = false,
  className,
}: VehicleImageProps) {
  const { t } = useI18n()
  const key = vehiclePhotoKey(makeName, modelName, year)
  const [result, setResult] = useState<{ key: string; photo: VehiclePhoto | null } | null>(null)

  useEffect(() => {
    let active = true
    loadVehiclePhoto(makeName, modelName, year)
      .catch(() => null)
      .then((photo) => {
        if (active) setResult({ key, photo })
      })
    return () => {
      active = false
    }
  }, [key, makeName, modelName, year])

  if (result?.key !== key) {
    return <div className="absolute inset-0 animate-pulse bg-secondary" />
  }

  const { photo } = result
  if (!photo) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-secondary text-muted-foreground">
        <Car className="h-10 w-10" />
        <span className="text-xs">{t("Foto não disponível")}</span>
      </div>
    )
  }

  const note = photo.match === "model" ? t("Foto do modelo, pode ser de outro ano ou versão") : undefined

  return (
    <>
      <img
        src={size === "large" ? photo.largeUrl : photo.url}
        alt={`${makeName} ${modelName}`}
        title={note}
        loading="lazy"
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
        onError={() => setResult({ key, photo: null })}
      />
      {showCredit && (
        <a
          href={photo.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="absolute end-2 top-2 z-10 max-w-[85%] truncate rounded bg-background/80 px-2 py-1 text-[10px] text-foreground/80 backdrop-blur-sm hover:text-foreground"
        >
          {note && `${note} · `}
          {t("Foto: {author}", { author: t(photo.author) })}
          {photo.license && ` (${photo.license})`}
        </a>
      )}
    </>
  )
}
