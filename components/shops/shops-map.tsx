"use client"

import { useEffect, useRef } from "react"
import { LngLatBounds, Marker, type Map } from "maplibre-gl"
import { useI18n } from "@/lib/i18n"
import type { ShopResult } from "@/lib/shops/queries"
import { cn } from "@/lib/utils"
import { createMap } from "./map-base"

const pinClass = (selected: boolean) =>
  cn(
    "flex h-9 max-w-44 cursor-pointer items-center rounded-full border-2 px-3 text-sm font-medium shadow-lg transition-colors",
    selected
      ? "z-10 border-foreground bg-primary text-primary-foreground"
      : "border-primary bg-card text-foreground hover:bg-secondary"
  )

export default function ShopsMap({
  shops,
  near,
  selectedId,
  onSelect,
}: {
  shops: ShopResult[]
  near: { lat: number; lng: number } | null
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const { t } = useI18n()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<Map | null>(null)
  const pins = useRef(new globalThis.Map<string, HTMLButtonElement>())
  const select = useRef(onSelect)
  useEffect(() => {
    select.current = onSelect
  }, [onSelect])

  useEffect(() => {
    const instance = createMap(container.current!, {})
    map.current = instance
    return () => instance.remove()
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const bounds = new LngLatBounds()
    const markers = shops.map((shop) => {
      const element = document.createElement("button")
      element.type = "button"
      element.className = pinClass(false)
      const name = document.createElement("span")
      name.className = "truncate"
      name.textContent = shop.name
      element.append(name)
      element.addEventListener("click", () => select.current(shop.id))
      pins.current.set(shop.id, element)
      bounds.extend([shop.lng, shop.lat])
      return new Marker({ element }).setLngLat([shop.lng, shop.lat]).addTo(instance)
    })
    if (near) {
      const element = document.createElement("div")
      element.className = "h-4 w-4 rounded-full border-2 border-foreground bg-accent"
      element.setAttribute("role", "img")
      element.setAttribute("aria-label", t("Sua localização"))
      markers.push(new Marker({ element }).setLngLat([near.lng, near.lat]).addTo(instance))
      bounds.extend([near.lng, near.lat])
    }
    if (!bounds.isEmpty()) instance.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 0 })
    return () => {
      markers.forEach((marker) => marker.remove())
      pins.current.clear()
    }
  }, [shops, near, t])

  useEffect(() => {
    // O MapLibre usa classes próprias no elemento do marcador, então só as nossas são trocadas.
    pins.current.forEach((element, id) => {
      const own = [...element.classList].filter((name) => name.startsWith("maplibregl-"))
      element.className = cn(pinClass(id === selectedId), own)
      element.setAttribute("aria-pressed", String(id === selectedId))
    })
    const shop = shops.find((s) => s.id === selectedId)
    if (shop) map.current?.easeTo({ center: [shop.lng, shop.lat], duration: 400 })
  }, [selectedId, shops])

  return <div ref={container} className="h-full w-full [&_canvas]:brightness-150" />
}
