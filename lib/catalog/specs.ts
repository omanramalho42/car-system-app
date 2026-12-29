import { msg } from "@/lib/i18n/translator"

/** O que o nome da versao na FIPE diz sobre o carro: "ASX 2.0 16V 4x2 Flex Aut." */
export interface VersionSpecs {
  engine?: string
  turbo?: boolean
  valves?: number
  power?: string
  fuel?: Fuel
  transmission?: "Automático" | "Manual"
  drive?: "4x2" | "4x4"
}

export const fuels = ["Flex", "Gasolina", "Diesel", "Híbrido", "Elétrico"] as const
export type Fuel = (typeof fuels)[number]

/** Textos para `t()`, na tela. */
export const fuelLabels: Record<Fuel, string> = {
  Flex: msg("Flex"),
  Gasolina: msg("Gasolina"),
  Diesel: msg("Diesel"),
  Híbrido: msg("Híbrido"),
  Elétrico: msg("Elétrico"),
}
export const transmissionLabels: Record<"Automático" | "Manual", string> = {
  Automático: msg("Câmbio automático"),
  Manual: msg("Câmbio manual"),
}

export function parseSpecs(version: string): VersionSpecs {
  const text = version
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
  const specs: VersionSpecs = {}

  // Varias cilindradas no nome ("2.0/ 2.0 Flex") so valem quando sao a mesma.
  const engines = new Set(text.match(/(?<![\d.])[0-8]\.\d(?![\d.])/g))
  if (engines.size === 1) specs.engine = [...engines][0]
  if (/\b(turbo|tb|tsi|tfsi|thp|tgdi|t200|t270|bi-?turbo|ecoboost)\b/.test(text)) specs.turbo = true
  const valves = text.match(/\b(\d{1,2})v\b/)
  if (valves && Number(valves[1]) >= 6) specs.valves = Number(valves[1])
  const power = text.match(/\b(\d{2,3}) ?cv\b/)
  if (power) specs.power = `${power[1]} cv`

  // Gasolina nao aparece no nome, entao so e mostrada quando a FIPE escreve.
  if (/eletric|\bbev\b|\bev\b/.test(text)) specs.fuel = "Elétrico"
  else if (/hibrid|\(hib|hybrid|\bphev\b/.test(text)) specs.fuel = "Híbrido"
  else if (/diesel|\bdies?\b|\btdi\b/.test(text)) specs.fuel = "Diesel"
  else if (/flex/.test(text)) specs.fuel = "Flex"
  else if (/gasolina/.test(text)) specs.fuel = "Gasolina"

  if (/\baut\b|automatic|dualogic|\bcvt\b|i.?motion|easytronic|tiptronic|powershift|\bgsr\b/.test(text)) {
    specs.transmission = "Automático"
  } else if (/\bmec\b|manual/.test(text)) specs.transmission = "Manual"

  if (/\b(4x4|4wd|awd|4matic|quattro|awc)\b/.test(text)) specs.drive = "4x4"
  else if (/\b(4x2|2wd|fwd)\b/.test(text)) specs.drive = "4x2"
  return specs
}
