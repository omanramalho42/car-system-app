import { useEffect, useState } from "react"
import type { CatalogDetails } from "@/lib/catalog"

const cache = new Map<string, Promise<CatalogDetails | null>>()

function load(make: string, model: string, year: number) {
  const params = new URLSearchParams({ make, model, year: String(year) })
  const key = params.toString()
  const cached = cache.get(key)
  if (cached) return cached
  const request = fetch(`/api/vehicles/details?${key}`).then((res) => {
    if (res.ok) return res.json()
    if (res.status === 404) return null
    throw new Error(`Details request failed: ${res.status}`)
  })
  cache.set(key, request)
  // Uma falha de rede nao pode ficar guardada como resposta.
  request.catch(() => cache.delete(key))
  return request
}

/** Busca pelo nome, para achar tambem os carros salvos com os codigos da base antiga. */
export function useVehicleDetails(makeName: string, modelName: string, year: number) {
  const key = `${makeName}|${modelName}|${year}`
  const [result, setResult] = useState<{ key: string; details: CatalogDetails | null; failed?: boolean } | null>(null)

  useEffect(() => {
    let active = true
    load(makeName, modelName, year)
      .then((details) => active && setResult({ key, details }))
      .catch(() => active && setResult({ key, details: null, failed: true }))
    return () => {
      active = false
    }
  }, [key, makeName, modelName, year])

  const current = result?.key === key ? result : null
  return { details: current?.details ?? null, loading: !current, failed: current?.failed ?? false }
}
