"use client"

import { useEffect, useRef } from "react"
import { Marker, type Map } from "maplibre-gl"
import { createMap } from "./map-base"

export interface Point {
  lat: number
  lng: number
}

/** O dono ajusta o ponto exato clicando no mapa ou arrastando o marcador. */
export default function LocationPicker({ value, onChange }: { value: Point | null; onChange: (point: Point) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<Map | null>(null)
  const marker = useRef<Marker | null>(null)
  /** Ponto vindo do próprio mapa: não precisa recentralizar a visão. */
  const lastPicked = useRef<Point | null>(null)
  const change = useRef(onChange)
  useEffect(() => {
    change.current = onChange
  }, [onChange])

  useEffect(() => {
    const instance = createMap(container.current!, {})
    const pick = (point: Point) => {
      lastPicked.current = { lat: point.lat, lng: point.lng }
      change.current(lastPicked.current)
    }
    const pin = new Marker({ draggable: true, color: "oklch(0.65 0.18 220)" })
    pin.on("dragend", () => pick(pin.getLngLat()))
    instance.on("click", (event) => pick(event.lngLat))
    instance.getCanvas().style.cursor = "crosshair"
    map.current = instance
    marker.current = pin
    return () => instance.remove()
  }, [])

  useEffect(() => {
    if (!map.current || !marker.current) return
    if (!value) {
      marker.current.remove()
      return
    }
    marker.current.setLngLat([value.lng, value.lat]).addTo(map.current)
    if (value !== lastPicked.current) map.current.jumpTo({ center: [value.lng, value.lat], zoom: 16 })
  }, [value])

  return <div ref={container} className="h-full w-full [&_canvas]:brightness-150" />
}
