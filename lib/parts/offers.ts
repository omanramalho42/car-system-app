/** Regras sobre a resposta do PriceWise. Sem rede, para valer igual nos testes. */
import { z } from "zod"

export const partQuerySchema = z.object({
  name: z.string().trim().min(3).max(120),
  brand: z.string().trim().min(2).max(60),
  partCode: z.string().trim().max(60).refine((code) => plain(code).length >= 3),
})
export type PartQuery = z.infer<typeof partQuerySchema>

/** Só o que esta tela usa de `POST /v1/comparisons/evaluate`. */
export const evaluationSchema = z.object({
  status: z.string(),
  candidates: z.array(
    z.object({
      source: z.string(),
      url: z.string().nullable(),
      title: z.string(),
      verdict: z.string(),
      is_outlier: z.boolean(),
      stale_data: z.boolean(),
      attributes: z.record(z.unknown()),
      price: z.object({
        price_amount: z.number(),
        shipping_amount: z.number().nullable(),
        currency: z.string(),
      }),
    })
  ),
  source_errors: z.array(z.object({ error_type: z.string() })),
})
export type Evaluation = z.infer<typeof evaluationSchema>

export interface PartOffer {
  source: string
  title: string
  url: string
  /** Preço de uma unidade, em centavos, sem frete. */
  priceCents: number
  /** Nulo quando o site não informa. */
  shippingCents: number | null
}

export interface PartPrices {
  offers: PartOffer[]
  /** Verdadeiro quando algum site não respondeu. */
  partial: boolean
}

const MAX_OFFERS = 5

function plain(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "")
}

/** O código precisa aparecer inteiro: GP30123 vale para "GP 30123" e "GP-30123", não para "GP301234". */
export function mentionsCode(title: string, partCode: string) {
  const code = plain(partCode)
  if (!code) return false
  return new RegExp(`(?<![a-z0-9])${[...code].join("[^a-z0-9]*")}(?![a-z0-9])`).test(title.toLowerCase())
}

const isHttps = (url: string | null): url is string => Boolean(url?.startsWith("https://"))

/**
 * O PriceWise compara marca e código, mas aceita códigos parecidos e anúncios sem código.
 * Uma peça errada não serve no carro, então aqui só passa quem traz o código pedido.
 */
export function readOffers(evaluation: Evaluation, partCode: string): PartPrices {
  const offers = evaluation.candidates.flatMap((candidate): PartOffer[] => {
    const { price, attributes } = candidate
    const model = attributes.model
    const sameCode =
      mentionsCode(candidate.title, partCode) || (typeof model === "string" && plain(model) === plain(partCode))
    const pack = attributes.pack_qty
    if (!sameCode || candidate.verdict === "unverified" || candidate.is_outlier || candidate.stale_data) return []
    if (typeof pack === "number" && pack > 1) return []
    if (price.currency !== "BRL" || price.price_amount <= 0 || !isHttps(candidate.url)) return []
    return [
      {
        source: candidate.source,
        title: candidate.title,
        url: candidate.url,
        priceCents: Math.round(price.price_amount * 100),
        shippingCents: price.shipping_amount === null ? null : Math.round(price.shipping_amount * 100),
      },
    ]
  })
  return {
    offers: offers.sort((a, b) => a.priceCents - b.priceCents).slice(0, MAX_OFFERS),
    partial: evaluation.source_errors.length > 0,
  }
}
