import { msg } from "@/lib/i18n/translator"
import type { PlaceKind } from "./tools"

export interface Place {
  id: string
  /** Vazio quando o mapa não traz o nome. */
  name: string
  address: string
  distanceKm: number
  lat: number
  lon: number
  phone?: string
  website?: string
  openingHours?: string
  /** Loja cadastrada no app. */
  shopSlug?: string
}

export const placeLabels: Record<PlaceKind, string> = {
  dealership: msg("Concessionárias e lojas de carros"),
  car_wash: msg("Lava-jatos"),
  mechanic: msg("Oficinas"),
  tires: msg("Lojas de pneus"),
  parts: msg("Autopeças"),
  fuel: msg("Postos de combustível"),
  charging: msg("Pontos de recarga"),
}

export type PlacesError = "location_denied" | "city_not_found" | "unavailable"

function currentPosition() {
  return new Promise<GeolocationPosition | null>((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout: 10000, maximumAge: 300000 })
  })
}

export async function findPlaces(
  kind: PlaceKind,
  city?: string,
  specialty?: string
): Promise<{ places: Place[] } | { error: PlacesError }> {
  const params = new URLSearchParams({ kind })
  if (specialty) params.set("specialty", specialty)
  if (city) {
    params.set("city", city)
  } else {
    const position = await currentPosition()
    if (!position) return { error: "location_denied" }
    params.set("lat", String(position.coords.latitude))
    params.set("lon", String(position.coords.longitude))
  }
  try {
    const res = await fetch(`/api/assistant/places?${params}`)
    const data = await res.json()
    if (res.ok) return { places: data.places }
    return { error: data.error === "city_not_found" ? "city_not_found" : "unavailable" }
  } catch {
    return { error: "unavailable" }
  }
}
