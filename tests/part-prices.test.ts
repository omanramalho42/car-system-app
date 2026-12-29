import { describe, expect, it } from "vitest"
import { mentionsCode, partQuerySchema, readOffers, type Evaluation } from "@/lib/parts/offers"

type Candidate = Evaluation["candidates"][number]
const candidate = (values: Partial<Candidate> = {}, price: Partial<Candidate["price"]> = {}): Candidate => ({
  source: "amazon",
  url: "https://www.amazon.com.br/dp/B000000001",
  title: "Amortecedor Dianteiro Cofap GP30123",
  verdict: "exact",
  is_outlier: false,
  stale_data: false,
  attributes: {},
  price: { price_amount: 320.5, shipping_amount: null, currency: "BRL", ...price },
  ...values,
})
const read = (candidates: Candidate[], source_errors: Evaluation["source_errors"] = []) =>
  readOffers({ status: "completed", candidates, source_errors }, "GP30123")

describe("código da peça", () => {
  it("aceita separadores e recusa códigos que só contêm o pedido", () => {
    expect(mentionsCode("Amortecedor GP-30123 Cofap", "gp30123")).toBe(true)
    expect(mentionsCode("Amortecedor GP 30123", "GP30123")).toBe(true)
    expect(mentionsCode("Amortecedor GP301234", "GP30123")).toBe(false)
    expect(mentionsCode("Amortecedor XGP30123", "GP30123")).toBe(false)
  })

  it("exige marca e código para pesquisar", () => {
    const part = { name: "Amortecedor", brand: "Cofap", partCode: "GP30123" }
    expect(partQuerySchema.safeParse(part).success).toBe(true)
    expect(partQuerySchema.safeParse({ ...part, brand: " " }).success).toBe(false)
    expect(partQuerySchema.safeParse({ ...part, partCode: "--" }).success).toBe(false)
  })
})

describe("anúncios", () => {
  it("ordena por preço, em centavos", () => {
    const { offers, partial } = read([candidate(), candidate({}, { price_amount: 299.9, shipping_amount: 20 })])
    expect(offers.map((o) => [o.priceCents, o.shippingCents])).toEqual([[29990, 2000], [32050, null]])
    expect(partial).toBe(false)
  })

  it("descarta o que não é a mesma peça ou não tem preço confiável", () => {
    const rejected = [
      candidate({ title: "Amortecedor Dianteiro Cofap" }),
      candidate({ verdict: "unverified" }),
      candidate({ is_outlier: true }),
      candidate({ stale_data: true }),
      candidate({ attributes: { pack_qty: 2 } }),
      candidate({ url: "javascript:alert(1)" }),
      candidate({ url: null }),
      candidate({}, { currency: "USD" }),
    ]
    expect(read(rejected).offers).toEqual([])
  })

  it("aceita o código que vem na ficha do anúncio", () => {
    expect(read([candidate({ title: "Amortecedor Cofap", attributes: { model: "gp-30123" } })]).offers).toHaveLength(1)
  })

  it("avisa quando um site falhou", () => {
    expect(read([], [{ error_type: "blocked" }])).toEqual({ offers: [], partial: true })
  })
})
