import { AttributionControl, Map, NavigationControl, setWorkerUrl, type MapOptions } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString())

/** Centro aproximado do Brasil, para quando ainda não há nenhum ponto. */
export const BRAZIL: [number, number] = [-51.9, -14.2]

export function createMap(container: HTMLElement, options: Partial<MapOptions>) {
  const map = new Map({
    container,
    style: "https://tiles.openfreemap.org/styles/dark",
    center: BRAZIL,
    zoom: 3.2,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    locale: { "NavigationControl.ZoomIn": "Aproximar", "NavigationControl.ZoomOut": "Afastar" },
    ...options,
  })
  map.touchZoomRotate.disableRotation()
  map.addControl(new NavigationControl({ showCompass: false }), "top-right")
  map.addControl(new AttributionControl({ compact: true }))
  return map
}
