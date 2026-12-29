import { localToday } from "@/lib/dates"
import type { ActionName, PlaceKind } from "./tools"

/** Comandos que a mascote entende sem IA. */
export type LocalIntent =
  | { type: "action"; name: ActionName; draft: Record<string, unknown> }
  | { type: "places"; kind: PlaceKind; city?: string }
  | { type: "manual"; query: string }
  | { type: "insights" }
  | { type: "alerts" }
  | { type: "summary" }
  | { type: "help" }

export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** "1.234,56", "82.500" e "40.5" viram número, no costume brasileiro. */
export function parseNumber(text: string) {
  if (text.includes(",")) return Number(text.replace(/\./g, "").replace(",", "."))
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ""))
  return Number(text)
}

const NUMBER = "(\\d+(?:[.,]\\d+)*)"

function pick(text: string, ...patterns: string[]) {
  for (const pattern of patterns) {
    const match = text.match(new RegExp(pattern))
    if (match) return parseNumber(match[1])
  }
}

const cost = (text: string) => pick(text, `r\\$\\s*${NUMBER}`, `${NUMBER}\\s*(?:reais|real|conto)`)

function mileage(text: string) {
  const thousands = pick(text, `${NUMBER}\\s*mil\\s*(?:km|quilometros)`)
  return thousands ? thousands * 1000 : pick(text, `${NUMBER}\\s*(?:km|quilometros)`)
}

const places: [RegExp, PlaceKind][] = [
  [/lava[\s-]?(jato|rapido|car)|lavar o carro|lavagem/, "car_wash"],
  [/concessionaria|loja de carro|comprar (um )?(carro|veiculo)/, "dealership"],
  [/borracharia|borracheiro|loja de pneu/, "tires"],
  [/autopeca|auto peca|loja de peca/, "parts"],
  [/oficina|mecanic[oa]/, "mechanic"],
  [/ponto de recarga|carregador|eletroposto/, "charging"],
  [/posto/, "fuel"],
]

export function parseLocal(message: string): LocalIntent {
  const text = fold(message)

  const manual = message.match(/manual\s*(?:sobre|:|,|d[eo]\s+carro\s+sobre)?\s*(.*)/i)
  if (manual) return { type: "manual", query: manual[1].replace(/[?.!]+$/, "").trim() }

  if (/abastec|enchi o tanque/.test(text)) {
    return {
      type: "action",
      name: "save_fuel",
      draft: {
        date: localToday(),
        liters: pick(text, `${NUMBER}\\s*(?:l\\b|litros?)`),
        cost: cost(text),
        odometer: mileage(text),
        fuelType: /etanol|alcool/.test(text) ? "etanol" : /diesel/.test(text) ? "diesel" : /gnv/.test(text) ? "gnv" : "gasolina",
      },
    }
  }
  if (/gastei|paguei|nota fiscal|comprovante/.test(text)) {
    const what = message.match(/(?:\bn[oa]s?|\bcom|\bde|\bpel[oa])\s+(?!R?\$?\s*\d)([^\d,.]{3,60})/i)?.[1].trim()
    return {
      type: "action",
      name: "save_expense",
      draft: {
        date: localToday(),
        title: what ? what[0].toUpperCase() + what.slice(1) : "",
        description: "",
        cost: cost(text) ?? pick(text, `(?:gastei|paguei)\\s*${NUMBER}`),
        category: /seguro/.test(text) ? "insurance" : /peca|pneu|bateria/.test(text) ? "parts" : /revis|conserto|oficina|troca/.test(text) ? "repair" : "other",
      },
    }
  }
  if (/lembr|criar? (um )?alerta|me avis/.test(text)) {
    const what = message.match(/(?:lembr\w*|avis\w*|alerta)\s+(?:de\s+|para\s+|quando\s+|da\s+|do\s+)?(.{3,80})/i)?.[1]
    return {
      type: "action",
      name: "create_alert",
      draft: {
        title: what ? what[0].toUpperCase() + what.slice(1).replace(/[.!?]+$/, "") : "",
        description: "",
        dueDate: "",
        dueMileage: mileage(text),
        type: "maintenance",
        severity: "attention",
      },
    }
  }
  for (const [pattern, kind] of places) {
    if (pattern.test(text)) {
      const city = message.match(/\b(?:em|na cidade de)\s+([\p{L}][\p{L}\s,'-]{2,60})/iu)?.[1].trim()
      return { type: "places", kind, city }
    }
  }
  const reading = text.match(/^(?:meu carro )?(?:esta|estou|ta|to)\s+(?:com|em)\s/) && mileage(text)
  if (reading) return { type: "action", name: "save_odometer", draft: { odometer: reading } }
  if (/problema|cronic|defeito|dificil de achar|dificeis de achar|revis/.test(text)) return { type: "insights" }
  if (/alerta|vencid|atrasad|pendente/.test(text)) return { type: "alerts" }
  if (/consumo|gasto|resumo|quanto/.test(text)) return { type: "summary" }
  return { type: "help" }
}
