import { describe, expect, it } from "vitest"
import { fromDraft, hasInvalidPrice, toDraft } from "@/components/quotes/draft"
import { addDays, isExpired, quoteTotals, todayInBrazil } from "@/lib/quotes/format"
import { starterTemplates, starterTemplatesFor } from "@/lib/quotes/starter-templates"
import type { QuoteItemContent } from "@/lib/quotes/types"
import { pathErrors, quoteContentSchema, quoteRequestSchema, sendErrors } from "@/lib/quotes/validation"
import { isSpecialty } from "@/lib/shops/specialties"

const part: QuoteItemContent = {
  kind: "part",
  serviceType: null,
  name: "Amortecedor dianteiro",
  description: "",
  brand: "Cofap",
  partCode: "GP30123",
  quantity: 2,
  unitPriceCents: 32050,
  suppliedBy: "shop",
}
const service: QuoteItemContent = {
  ...part,
  kind: "service",
  serviceType: "troca-de-amortecedores",
  name: "Troca de amortecedores",
  quantity: 1,
  unitPriceCents: 18000,
}
const content = { title: "Suspensão", plan: "", executionDays: null, warrantyDays: null, items: [service, part] }

describe("totais", () => {
  it("deixa fora do total as peças que o cliente compra", () => {
    const bought = { ...part, suppliedBy: "customer" as const, unitPriceCents: 5000 }
    expect(quoteTotals([service, part, bought])).toEqual({
      services: 18000,
      parts: 64100,
      customerParts: 10000,
      total: 82100,
    })
  })
})

describe("validade", () => {
  it("usa o dia do Brasil e vale até o fim do último dia", () => {
    const night = new Date("2026-12-30T01:00:00Z")
    expect(todayInBrazil(night)).toBe("2026-12-29")
    const quote = { status: "sent" as const, validUntil: "2026-12-29" }
    expect(isExpired(quote, "2026-12-29")).toBe(false)
    expect(isExpired(quote, "2026-12-30")).toBe(true)
    expect(isExpired({ ...quote, status: "approved" }, "2026-12-30")).toBe(false)
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05")
  })
})

describe("envio", () => {
  it("exige preço só do que a oficina cobra", () => {
    const items = [{ ...service, unitPriceCents: null }, { ...part, suppliedBy: "customer" as const, unitPriceCents: null }]
    expect(Object.keys(sendErrors({ ...content, items }, "2027-01-05", "2026-12-29"))).toEqual(["items.0.unitPriceCents"])
  })

  it("recusa orçamento vazio, sem título ou já vencido", () => {
    expect(Object.keys(sendErrors({ ...content, title: "", items: [] }, "2026-12-28", "2026-12-29"))).toEqual([
      "title",
      "items",
      "validUntil",
    ])
    expect(sendErrors(content, "2026-12-29", "2026-12-29")).toEqual({})
  })

  it("limpa campos que não são do tipo do item e aponta o erro pela linha", () => {
    const parsed = quoteContentSchema.parse({ ...content, items: [{ ...service, brand: "X", suppliedBy: "customer" }] })
    expect(parsed.items[0]).toMatchObject({ brand: null, partCode: null, suppliedBy: "shop" })
    const bad = quoteContentSchema.safeParse({ ...content, items: [service, { ...part, name: " ", quantity: 0 }] })
    expect(Object.keys(pathErrors(bad.error!))).toEqual(["items.1.name", "items.1.quantity"])
  })
})

describe("pedido", () => {
  const request = {
    vehicleMake: "Chevrolet",
    vehicleModel: "Onix",
    vehicleYear: 2020,
    vehiclePlate: "abc-1d23",
    vehicleMileage: null,
    customerPhone: "(11) 98888-7777",
    problem: "Barulho na suspensão dianteira",
  }
  it("normaliza placa e telefone", () => {
    expect(quoteRequestSchema.parse(request)).toMatchObject({ vehiclePlate: "ABC1D23", customerPhone: "11988887777" })
    expect(quoteRequestSchema.parse({ ...request, vehiclePlate: "", customerPhone: "" })).toMatchObject({
      vehiclePlate: null,
      customerPhone: null,
    })
  })
  it("recusa placa e ano impossíveis", () => {
    const result = quoteRequestSchema.safeParse({ ...request, vehiclePlate: "AB12", vehicleYear: 3000 })
    expect(Object.keys(pathErrors(result.error!))).toEqual(["vehicleYear", "vehiclePlate"])
  })
})

describe("edição", () => {
  it("vai e volta sem mudar o item", () => {
    const large = { ...part, unitPriceCents: 123456 }
    for (const item of [large, { ...part, unitPriceCents: null }]) expect(fromDraft(toDraft(item))).toEqual(item)
  })
  it("percebe preço ilegível", () => {
    expect(hasInvalidPrice({ ...toDraft(part), price: "12,3,4" })).toBe(true)
    expect(hasInvalidPrice({ ...toDraft(part), price: "" })).toBe(false)
  })
})

describe("modelos prontos", () => {
  it("são válidos e usam especialidades existentes", () => {
    for (const starter of starterTemplates) {
      expect(quoteContentSchema.parse(starter.content)).toEqual(starter.content)
      expect(starter.specialties.every(isSpecialty)).toBe(true)
    }
    expect(starterTemplatesFor(["suspensao-freios"]).map((s) => s.id)).toContain("suspensao-dianteira")
  })
})
