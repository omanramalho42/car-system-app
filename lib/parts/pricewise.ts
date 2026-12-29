import "server-only"
import { evaluationSchema, readOffers, type PartPrices, type PartQuery } from "./offers"

/** A API dorme no plano grátis do Render e pode levar quase um minuto para acordar. */
const TIMEOUT_MS = 55_000

export const isPricewiseConfigured = () => Boolean(process.env.PRICEWISE_API_URL && process.env.PRICEWISE_API_KEY)

/** Procura a peça nas lojas online. Nem o valor da oficina nem dados do cliente saem do app. */
export async function searchPartPrices({ name, brand, partCode }: PartQuery): Promise<PartPrices> {
  const base = process.env.PRICEWISE_API_URL!.replace(/\/+$/, "")
  const response = await fetch(`${base}/v1/comparisons/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": process.env.PRICEWISE_API_KEY! },
    body: JSON.stringify({
      product: { title: `${name} ${brand} ${partCode}`, brand, model: partCode, currency: "BRL" },
      search_by_name: true,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`PriceWise respondeu ${response.status}`)
  const evaluation = evaluationSchema.parse(await response.json())
  if (evaluation.status !== "completed") throw new Error(`PriceWise terminou como ${evaluation.status}`)
  return readOffers(evaluation, partCode)
}
