import { describe, expect, it } from "vitest"
import { parseLocal, parseNumber } from "@/lib/assistant/local"

describe("parseNumber", () => {
  it("lê números no costume brasileiro", () => {
    expect(parseNumber("1.234,56")).toBe(1234.56)
    expect(parseNumber("82.500")).toBe(82500)
    expect(parseNumber("40.5")).toBe(40.5)
  })
})

describe("parseLocal", () => {
  it("separa litros, valor e quilometragem", () => {
    expect(parseLocal("Abasteci 40,5 litros de etanol por R$ 180 com 82 mil km")).toMatchObject({
      name: "save_fuel",
      draft: { liters: 40.5, cost: 180, odometer: 82000, fuelType: "etanol" },
    })
  })
  it("entende gastos e lembretes", () => {
    expect(parseLocal("gastei 300 reais na revisão")).toMatchObject({
      name: "save_expense",
      draft: { title: "Revisão", cost: 300, category: "repair" },
    })
    expect(parseLocal("me lembre de trocar o óleo com 80 mil km")).toMatchObject({
      name: "create_alert",
      draft: { dueMileage: 80000 },
    })
  })
  it("acha o tipo de lugar e a cidade", () => {
    expect(parseLocal("lava-jato em Goiânia")).toEqual({ type: "places", kind: "car_wash", city: "Goiânia" })
    expect(parseLocal("concessionária perto de mim")).toEqual({ type: "places", kind: "dealership", city: undefined })
  })
  it("tira o assunto da busca no manual", () => {
    expect(parseLocal("manual: pressão dos pneus")).toEqual({ type: "manual", query: "pressão dos pneus" })
  })
  it("entende problemas do modelo e a quilometragem atual", () => {
    expect(parseLocal("problemas crônicos do ASX")).toEqual({ type: "insights" })
    expect(parseLocal("estou com 78.500 km")).toMatchObject({ name: "save_odometer", draft: { odometer: 78500 } })
  })
})
