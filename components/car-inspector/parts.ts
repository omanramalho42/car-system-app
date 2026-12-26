import type { Alert } from "@/lib/vehicle-store"
import { isAlertOverdue } from "@/lib/vehicle-store"

export type Position = "fl" | "fr" | "rl" | "rr" | "left" | "right" | "front" | "rear"

const positionNames: Record<Position, { masculine: string; feminine: string }> = {
  fl: { masculine: "dianteiro esquerdo", feminine: "dianteira esquerda" },
  fr: { masculine: "dianteiro direito", feminine: "dianteira direita" },
  rl: { masculine: "traseiro esquerdo", feminine: "traseira esquerda" },
  rr: { masculine: "traseiro direito", feminine: "traseira direita" },
  left: { masculine: "esquerdo", feminine: "esquerda" },
  right: { masculine: "direito", feminine: "direita" },
  front: { masculine: "dianteiro", feminine: "dianteira" },
  rear: { masculine: "traseiro", feminine: "traseira" },
}

const CORNERS: Position[] = ["fl", "fr", "rl", "rr"]
const SIDES: Position[] = ["left", "right"]

interface PartInfo {
  label: string
  /** Nome de uma unidade só, para peças que se repetem no carro. */
  single?: string
  feminine?: boolean
  positions?: Position[]
}

/** Os ids são os mesmos usados em fotos e anotações por peça na tela do veículo. */
export const partInfo: Record<string, PartInfo> = {
  front: { label: "Frente" },
  hood: { label: "Capô" },
  engine: { label: "Motor" },
  headlights: { label: "Faróis", single: "Farol", positions: SIDES },
  windshield: { label: "Para-brisa" },
  doors: { label: "Portas", single: "Porta", feminine: true, positions: CORNERS },
  tires: { label: "Pneus", single: "Pneu", positions: CORNERS },
  chassis: { label: "Chassi" },
  rear: { label: "Traseira" },
  mirrors: { label: "Retrovisores", single: "Retrovisor", positions: SIDES },
  bumpers: { label: "Para-choques", single: "Para-choque", positions: ["front", "rear"] },
  wheels: { label: "Rodas", single: "Roda", feminine: true, positions: CORNERS },
  trunk: { label: "Porta-malas" },
  windows: { label: "Vidros", single: "Vidro", positions: [...CORNERS, "rear"] },
  roof: { label: "Teto" },
}

export function positionLabel(part: string, position: Position) {
  return positionNames[position][partInfo[part]?.feminine ? "feminine" : "masculine"]
}

export function pieceLabel(part: string, position?: Position | null) {
  const info = partInfo[part]
  if (!info) return part
  return position ? `${info.single ?? info.label} ${positionLabel(part, position)}` : info.label
}

export type AlertLevel = "attention" | "critical"

export function alertLevel(alert: Alert): AlertLevel {
  return alert.severity === "critical" || isAlertOverdue(alert) ? "critical" : "attention"
}

/** Um alerta sem posição vale para todas as unidades da peça (por exemplo, os quatro pneus). */
export function alertMatches(alert: Alert, part: string, position?: Position | null) {
  if (alert.part !== part) return false
  return !alert.partPosition || !position || alert.partPosition === position
}

export function pieceAlertLevel(alerts: Alert[], part: string, position?: Position) {
  const matching = alerts.filter((a) => !a.completed && alertMatches(a, part, position))
  if (matching.length === 0) return null
  return matching.some((a) => alertLevel(a) === "critical") ? "critical" : "attention"
}
