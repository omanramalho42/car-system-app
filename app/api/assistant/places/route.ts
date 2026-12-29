import { NextResponse } from "next/server"
import { isDatabaseConfigured } from "@/lib/db"
import { searchShops } from "@/lib/shops/queries"
import { isSpecialty } from "@/lib/shops/specialties"
import type { Place } from "@/lib/assistant/places"
import { placeKinds, type PlaceKind } from "@/lib/assistant/tools"

const NOMINATIM = "https://nominatim.openstreetmap.org/search"

const tags: Record<PlaceKind, string> = {
  dealership: "[shop=car]",
  car_wash: "[amenity=car_wash]",
  mechanic: "[shop=car_repair]",
  tires: "[shop=tyres]",
  parts: "[shop=car_parts]",
  fuel: "[amenity=fuel]",
  charging: "[amenity=charging_station]",
}

const shopSpecialty: Partial<Record<PlaceKind, string>> = {
  car_wash: "lava-jato",
  mechanic: "mecanica",
  tires: "pneus",
}

/** Lojas cadastradas no app. Uma falha no banco não impede a busca no mapa. */
async function findShops(specialty: string | undefined, lat: number, lng: number): Promise<Place[]> {
  if (!specialty || !isDatabaseConfigured()) return []
  try {
    const shops = await searchShops({ specialty, near: { lat, lng, radiusKm: 30 } })
    return shops.slice(0, 5).map((shop) => ({
      id: shop.id,
      name: shop.name,
      address: [shop.district, shop.city].filter(Boolean).join(" - "),
      distanceKm: Math.round(Number(shop.distanceKm) * 10) / 10,
      lat: Number(shop.lat),
      lon: Number(shop.lng),
      shopSlug: shop.slug,
    }))
  } catch (error) {
    console.error("Assistente: falha ao buscar lojas", error instanceof Error ? error.message : error)
    return []
  }
}

interface NominatimResult {
  osm_type: string
  osm_id: number
  lat: string
  lon: string
  name?: string
  display_name: string
  address?: Record<string, string>
  extratags?: Record<string, string> | null
}

async function query(params: Record<string, string>): Promise<NominatimResult[]> {
  const res = await fetch(`${NOMINATIM}?${new URLSearchParams({ format: "jsonv2", ...params })}`, {
    headers: { "User-Agent": "AutoGest/1.0", "Accept-Language": "pt-BR" },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) throw new Error(`Nominatim ${res.status}`)
  return res.json()
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

function shortAddress({ address = {}, display_name }: NominatimResult) {
  const street = [address.road, address.house_number].filter(Boolean).join(", ")
  const area = address.suburb ?? address.neighbourhood ?? address.city_district
  const city = address.city ?? address.town ?? address.village ?? address.municipality
  return [street, area, city].filter(Boolean).join(" - ") || display_name
}

const webUrl = (url?: string) => (url && /^https?:\/\//i.test(url) ? url : undefined)

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const kind = params.get("kind") as PlaceKind
  const city = params.get("city")?.trim().slice(0, 120)
  if (!placeKinds.includes(kind)) return NextResponse.json({ error: "invalid_request" }, { status: 400 })

  try {
    let lat = params.has("lat") ? Number(params.get("lat")) : NaN
    let lon = params.has("lon") ? Number(params.get("lon")) : NaN
    if (city) {
      const [found] = await query({ q: city, limit: "1" })
      if (!found) return NextResponse.json({ error: "city_not_found" }, { status: 404 })
      lat = Number(found.lat)
      lon = Number(found.lon)
    }
    if (!(Math.abs(lat) <= 85 && Math.abs(lon) <= 180)) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 })
    }

    // Ponto arredondado (cerca de 1 km) no pedido externo: protege a localização e aproveita o cache.
    const centerLat = Math.round(lat * 100) / 100
    const centerLon = Math.round(lon * 100) / 100
    const search = (km: number) => {
      const dLat = km / 111
      const dLon = dLat / Math.cos((centerLat * Math.PI) / 180)
      return query({
        q: tags[kind],
        bounded: "1",
        limit: "40",
        addressdetails: "1",
        extratags: "1",
        viewbox: [centerLon - dLon, centerLat + dLat, centerLon + dLon, centerLat - dLat]
          .map((n) => n.toFixed(4))
          .join(","),
      })
    }
    const requested = params.get("specialty") ?? ""
    const [shops, results] = await Promise.all([
      findShops(isSpecialty(requested) ? requested : shopSpecialty[kind], lat, lon),
      search(5).then((near) => (near.length < 5 ? search(20) : near)),
    ])

    const found = results
      .map((r) => ({
        id: `${r.osm_type}/${r.osm_id}`,
        name: r.name ?? "",
        address: shortAddress(r),
        distanceKm: Math.round(distanceKm(lat, lon, Number(r.lat), Number(r.lon)) * 10) / 10,
        lat: Number(r.lat),
        lon: Number(r.lon),
        phone: r.extratags?.phone ?? r.extratags?.["contact:phone"],
        website: webUrl(r.extratags?.website ?? r.extratags?.["contact:website"]),
        openingHours: r.extratags?.opening_hours,
      }))
      // Um lugar sem nome no mapa ajuda pouco; fica depois dos outros.
      .sort((a, b) => Number(!a.name) - Number(!b.name) || a.distanceKm - b.distanceKm)
    // O mesmo lugar costuma estar no mapa como ponto e como prédio.
    const places: Place[] = found
      .filter((p, i) => found.findIndex((q) => q.name === p.name && q.address === p.address) === i)
      .slice(0, 8)
    return NextResponse.json({ places: [...shops, ...places] })
  } catch (error) {
    console.error("Assistente: falha ao buscar lugares", error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "unavailable" }, { status: 502 })
  }
}
