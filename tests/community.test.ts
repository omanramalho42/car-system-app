import { describe, expect, it } from "vitest"
import { publicName, searchTerms } from "@/lib/community/format"
import { postSchema } from "@/lib/community/validation"
import { reviewSchema } from "@/lib/reviews/validation"

describe("nome público", () => {
  it.each([
    ["Ana Souza Lima", "Ana L."],
    ["  bruno   dias ", "bruno D."],
    ["Carla", "Carla"],
    ["Li Élcio", "Li É."],
  ])("%s vira %s", (name, expected) => expect(publicName(name)).toBe(expected))
})

it("busca palavra por palavra, sem curingas do usuário", () => {
  expect(searchTerms("  toro 100% ")).toEqual(["%toro%", "%100\\%%"])
  expect(searchTerms(" ")).toEqual([])
})

describe("relato", () => {
  const post = {
    topic: "problema",
    title: "Bobina queimou",
    body: "Falhava em marcha lenta e acendeu a luz da injeção.",
    makeName: "Fiat",
    modelName: "Toro",
    year: 2020,
    mileageKm: 85000,
    shopId: null,
  }
  const errors = (input: object) =>
    postSchema.safeParse({ ...post, ...input }).error?.issues.map((issue) => issue.path[0]) ?? []

  it("exige o carro em problema e experiência", () => {
    const noCar = { makeName: "", modelName: "", year: null, mileageKm: null }
    expect(errors({})).toEqual([])
    expect(errors(noCar)).toEqual(["makeName", "modelName"])
    expect(errors({ ...noCar, topic: "dica" })).toEqual([])
    expect(errors({ ...noCar, topic: "dica", year: 2020 })).toEqual(["makeName", "modelName"])
  })

  it("recusa assunto, ano e quilometragem inválidos", () => {
    expect(errors({ topic: "x" })).toEqual(["topic"])
    expect(errors({ year: Number.NaN })).toEqual(["year"])
    expect(errors({ year: 3000, mileageKm: -1 })).toEqual(["year", "mileageKm"])
  })

  it("só guarda a loja em relatos de oficina", () => {
    const shopId = "7b0f7e0e-6c0a-4a63-9f0e-0d8c3b1f2a11"
    expect(postSchema.parse({ ...post, shopId }).shopId).toBeNull()
    expect(postSchema.parse({ ...post, topic: "oficina", shopId }).shopId).toBe(shopId)
  })
})

it("avaliação exige nota de 1 a 5", () => {
  const review = { rating: 5, body: "Serviço rápido e bem feito.", priceAsAgreed: null }
  expect(reviewSchema.safeParse(review).success).toBe(true)
  for (const rating of [0, 6, 4.5]) expect(reviewSchema.safeParse({ ...review, rating }).success).toBe(false)
})
