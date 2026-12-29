"use client"

import { use, useState, useEffect } from "react"
import { usePersonalVehicles, vehicleStore } from "@/lib/vehicle-store"
import { VehicleViewDetail } from "@/components/vehicle-view-detail"
import { Car, ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"

interface VehicleData {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  year: number
}

export default function VehiclePublicPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { t } = useI18n()
  const { id } = use(params)
  const vehicles = usePersonalVehicles()
  const [makeId, modelId, year] = id.split("-").map(Number)
  const [vehicleData, setVehicleData] = useState<VehicleData | null>(null)
  const [loading, setLoading] = useState(true)

  const personalVehicle = vehicles.find(
    (v) => v.makeId === makeId && v.modelId === modelId && v.year === year
  )
  const isPersonal = !!personalVehicle

  useEffect(() => {
    if (personalVehicle) {
      setVehicleData({
        makeId: personalVehicle.makeId,
        makeName: personalVehicle.makeName,
        modelId: personalVehicle.modelId,
        modelName: personalVehicle.modelName,
        year: personalVehicle.year,
      })
      setLoading(false)
      return
    }

    // A busca pode terminar depois que o veiculo salvo foi carregado do navegador.
    let cancelled = false

    async function fetchVehicle() {
      try {
        const res = await fetch(`/api/vehicles/details?makeId=${makeId}&modelId=${modelId}&year=${year}`)
        const data = res.ok ? await res.json() : null
        if (!cancelled) setVehicleData(data)
      } catch {
        if (!cancelled) setVehicleData(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchVehicle()
    return () => {
      cancelled = true
    }
  }, [makeId, modelId, year, personalVehicle])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!vehicleData) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 lg:px-6">
        <div className="flex flex-col items-center justify-center gap-6">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <Car className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-bold text-foreground">{t("Veículo não encontrado")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("Não foi possível carregar as informações deste veículo")}
          </p>
          <Link href="/explorar">
            <Button className="gap-2">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {t("Voltar ao Início")}
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <VehicleViewDetail
      vehicleData={vehicleData}
      personalVehicle={personalVehicle || null}
      isPersonal={isPersonal}
    />
  )
}
