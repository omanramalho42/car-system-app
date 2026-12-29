"use client"

import { useEffect } from "react"
import { manualKey, manualManager } from "@/lib/manual/manager"
import { vehicleStore } from "@/lib/vehicle-store"

/**
 * Baixa o manual quando um veiculo entra em "Meus Veiculos", em qualquer tela,
 * e apaga o arquivo quando o veiculo sai de la.
 */
export function ManualAutoDownload() {
  useEffect(() => {
    let known = vehicleStore.getSnapshot()
    let queue = Promise.resolve()
    const enqueue = (vehicles: typeof known) => {
      // Um de cada vez: os PDFs tem dezenas de megabytes.
      for (const vehicle of vehicles) {
        queue = queue
          .then(() => {
            // Pode ter sido removido enquanto esperava na fila.
            if (vehicleStore.isPersonalVehicle(vehicle.makeId, vehicle.modelId, vehicle.year)) {
              return manualManager.ensure(vehicle)
            }
          })
          .catch(() => {})
      }
    }

    enqueue(known)
    const unsubscribe = vehicleStore.subscribe(() => {
      const current = vehicleStore.getSnapshot()
      const currentKeys = new Set(current.map(manualKey))
      const knownKeys = new Set(known.map(manualKey))
      enqueue(current.filter((v) => !knownKeys.has(manualKey(v))))
      for (const v of known) if (!currentKeys.has(manualKey(v))) manualManager.remove(v).catch(() => {})
      known = current
    })
    return () => {
      unsubscribe()
    }
  }, [])

  return null
}
