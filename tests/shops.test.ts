import { describe, expect, it, vi } from "vitest"
import { createTranslator } from "@/lib/i18n/translator"
import { formatCnpj, isValidCnpj } from "@/lib/shops/cnpj"
import { lookupCompany, parseCompany } from "@/lib/shops/cnpj-lookup"
import { formatDistance, formatPrice, parsePrice, slugify } from "@/lib/shops/format"
import { isShopMediaUrl } from "@/lib/shops/media"
import { matchSpecialties, serviceTypes, specialties } from "@/lib/shops/specialties"
import { catalogItemSchema } from "@/lib/shops/validation"

vi.mock("server-only", () => ({}))

const pt = createTranslator("pt-BR", {})

describe("CNPJ", () => {
  it("aceita numérico e alfanumérico com dígitos certos", () => {
    expect(isValidCnpj("33.000.167/0001-01")).toBe(true)
    // Exemplo oficial da Receita Federal para o novo formato.
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true)
    expect(isValidCnpj("12abc34501de35")).toBe(true)
  })

  it("recusa dígito errado, repetido e incompleto", () => {
    for (const cnpj of ["33.000.167/0001-02", "12.ABC.345/01DE-36", "00.000.000/0000-00", "33000167", ""]) {
      expect(isValidCnpj(cnpj)).toBe(false)
    }
  })

  it("formata enquanto o usuário digita", () => {
    expect(formatCnpj("33000167000101")).toBe("33.000.167/0001-01")
    expect(formatCnpj("330")).toBe("33.0")
  })

  it("lê a situação e o ramo da resposta da Receita", () => {
    const company = parseCompany("1", {
      situacao_cadastral: 8,
      descricao_situacao_cadastral: "BAIXADA",
      cnae_fiscal: 6201501,
      cnaes_secundarios: [{ codigo: 4520001 }],
      cep: 1310100,
    })
    expect(company).toMatchObject({ active: false, automotive: true, zip: "01310100" })
  })

  it("usa a segunda fonte quando a primeira falha", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(Response.json({ situacao_cadastral: 2, razao_social: "OFICINA" }))
    vi.stubGlobal("fetch", fetchMock)
    expect(await lookupCompany("33000167000101")).toMatchObject({ ok: true, company: { active: true } })
    fetchMock.mockResolvedValue(new Response("", { status: 429 }))
    expect(await lookupCompany("33000167000101")).toEqual({ ok: false, reason: "unavailable" })
    vi.unstubAllGlobals()
  })
})

describe("preço", () => {
  it.each([
    ["1.234,56", 123456],
    ["R$ 80", 8000],
    ["80.50", 8050],
    ["1.500", 150000],
    ["19,99", 1999],
    ["abc", null],
    ["", null],
    ["-5", null],
  ])("lê %s", (text, cents) => expect(parsePrice(text)).toBe(cents))

  it("mostra a forma de cobrança", () => {
    expect(formatPrice({ priceType: "quote", priceCents: null }, pt)).toBe("Sob orçamento")
    expect(formatPrice({ priceType: "from", priceCents: 8000 }, pt)).toMatch(/^A partir de R\$\s80,00$/)
  })
})

describe("catálogo", () => {
  const item = {
    kind: "service" as const,
    specialty: "ignicao-injecao",
    serviceType: "limpeza-de-tbi",
    name: "Limpeza de TBI",
    description: "Com scanner",
    priceType: "fixed" as const,
    priceCents: 18000,
    priceVaries: true,
    durationMinutes: 60,
    warrantyDays: 90,
    media: [],
  }

  it("exige preço, exceto sob orçamento", () => {
    expect(catalogItemSchema.safeParse(item).success).toBe(true)
    expect(catalogItemSchema.safeParse({ ...item, priceCents: null }).success).toBe(false)
    expect(catalogItemSchema.parse({ ...item, priceType: "quote" })).toMatchObject({ priceCents: null, priceVaries: false })
  })

  it("recusa tipo de serviço de outra especialidade e o descarta em produtos", () => {
    expect(catalogItemSchema.safeParse({ ...item, specialty: "fume" }).success).toBe(false)
    expect(catalogItemSchema.parse({ ...item, kind: "product" }).serviceType).toBeNull()
  })

  it("não repete ids de tipos de serviço", () => {
    const ids = specialties.flatMap((s) => serviceTypes[s.id].map((t) => t.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe("mídia", () => {
  it("só aceita arquivos da própria loja no Blob", () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_AbC123_segredo")
    const base = "https://abc123.public.blob.vercel-storage.com"
    expect(isShopMediaUrl(`${base}/lojas/1/image-x.jpg`, "1")).toBe(true)
    expect(isShopMediaUrl(`${base}/lojas/2/image-x.jpg`, "1")).toBe(false)
    expect(isShopMediaUrl("https://outra.public.blob.vercel-storage.com/lojas/1/x.jpg", "1")).toBe(false)
    expect(isShopMediaUrl("javascript:alert(1)", "1")).toBe(false)
    vi.unstubAllEnvs()
  })
})

it("acha especialidades sem acento e por exemplo", () => {
  expect(matchSpecialties("vela")).toContain("ignicao-injecao")
  expect(matchSpecialties("lampada")).toEqual(expect.arrayContaining(["eletrica", "acessorios"]))
  expect(matchSpecialties("a")).toEqual([])
})

it("formata distância e endereço da página", () => {
  expect(formatDistance(0.04, pt)).toBe("100 m")
  expect(formatDistance(3.24, pt)).toBe("3,2 km")
  expect(slugify("Oficina São João & Cia")).toBe("oficina-sao-joao-cia")
})
