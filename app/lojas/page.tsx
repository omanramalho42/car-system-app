import type { Metadata } from "next"
import { ShopExplorer, type ExplorerFilters } from "@/components/shops/shop-explorer"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { isDatabaseConfigured } from "@/lib/db"
import { searchShops } from "@/lib/shops/queries"
import { isSpecialty } from "@/lib/shops/specialties"

export const metadata: Metadata = {
  title: "Lojas e serviços | AutoGest",
  description: "Encontre oficinas, lava-jatos e lojas de acessórios perto de você.",
}

type Params = Record<string, string | string[] | undefined>

function readFilters(params: Params): ExplorerFilters {
  const get = (key: string) => {
    const value = params[key]
    return (Array.isArray(value) ? value[0] : value) ?? ""
  }
  const lat = Number.parseFloat(get("lat"))
  const lng = Number.parseFloat(get("lng"))
  const radiusKm = Number.parseFloat(get("raio"))
  const located = Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  const specialty = get("especialidade")
  return {
    query: get("q").slice(0, 80),
    specialty: isSpecialty(specialty) ? specialty : "",
    near: located ? { lat, lng, radiusKm: radiusKm > 0 ? Math.min(radiusKm, 200) : 25 } : null,
  }
}

export default async function ShopsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const filters = readFilters(await searchParams)
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const shops = await searchShops({ ...filters, near: filters.near ?? undefined })
  // A chave refaz o campo de busca quando o usuário volta para outra busca pelo histórico.
  return <ShopExplorer key={filters.query} shops={shops} filters={filters} />
}
