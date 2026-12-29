import { describe, expect, it, vi } from "vitest"
import catalog from "@/services/manuals/catalog.json"
import { isAllowedManualUrl } from "@/lib/manual/catalog"
import { repairTextItems } from "@/lib/manual/glyphs"
import { findOfficialPage } from "@/lib/manual/pages"
import { parseManualRequest } from "@/lib/manual/request"
import { findManualSources } from "@/lib/manual/service"

vi.mock("server-only", () => ({}))

const find = (makeName: string, modelName: string, year: number) => findManualSources({ makeName, modelName, year })

describe("catálogo de manuais", () => {
  it("só tem endereços que o servidor aceita baixar e ids únicos", () => {
    expect(catalog.manuals.filter((m) => !isAllowedManualUrl(m.url))).toEqual([])
    expect(new Set(catalog.manuals.map((m) => m.id)).size).toBe(catalog.manuals.length)
    expect(catalog.manuals.filter((m) => m.yearTo < m.year)).toEqual([])
  })

  it("cada marca coletada tem data", () => {
    expect(Object.keys(catalog.collectedAt).sort()).toEqual([...new Set(catalog.manuals.map((m) => m.source))].sort())
  })
})

describe("busca do manual sem banco", () => {
  it("acha carros populares no Brasil, em português", async () => {
    for (const [make, model, year] of [
      ["Fiat", "Toro", 2020],
      ["Jeep", "Compass", 2019],
      ["Volkswagen", "Gol", 2018],
      ["CHEVROLET", "ONIX", 2025],
      ["Renault", "Sandero", 2016],
      ["Hyundai", "HB20S", 2026],
      ["Fiat", "Doblo", 2016],
    ] as const) {
      const [first] = await find(make, model, year)
      expect(first?.language, `${make} ${model} ${year}`).toBe("pt")
    }
  })

  it("nunca devolve o manual de outro ano ou de outro modelo", async () => {
    expect(await find("Fiat", "Toro", 2005)).toEqual([])
    expect(await find("Mitsubishi", "ASX", 2018)).toEqual([])
    const plus = await find("Chevrolet", "Onix Plus", 2025)
    const onix = await find("Chevrolet", "Onix", 2025)
    expect(plus[0].title).toBe("Chevrolet Onix Plus 2025")
    expect(onix[0].title).toBe("Chevrolet Onix 2025")
  })

  it("mostra o manual brasileiro antes do americano", async () => {
    expect((await find("Nissan", "Sentra", 2020)).map((s) => s.language)).toEqual(["pt", "en"])
  })
})

describe("pedido", () => {
  it("recusa parâmetros ausentes ou absurdos", () => {
    const parse = (query: string) => parseManualRequest(new URLSearchParams(query))
    expect(parse("make=Fiat&model=Toro&year=2020")).toEqual({ makeName: "Fiat", modelName: "Toro", year: 2020 })
    for (const query of ["", "make=Fiat&model=Toro", "make=Fiat&model=Toro&year=20x", "make=Fiat&model=Toro&year=1", `make=Fiat&model=${"a".repeat(61)}&year=2020`]) {
      expect(parse(query)).toBeNull()
    }
  })
})

it("abre a página da montadora no país do usuário", () => {
  expect(findOfficialPage("Chevrolet", "pt-BR")).toContain("chevrolet.com.br")
  expect(findOfficialPage("Chevrolet", "en")).toContain("chevrolet.com/")
  expect(findOfficialPage("Fiat", "en")).toContain("fiat.com.br")
  expect(findOfficialPage("Mitsubishi", "pt-BR")).toBeUndefined()
})

it("recupera o texto de PDFs com a fonte sem tabela de letras", () => {
  const items = [
    { str: "0DQXDO\u0003GH\u0003LQVWUXo}HV", fontName: "a" },
    { str: "VHQVRU", fontName: "a" },
    { str: "Texto normal, ação", fontName: "b" },
  ]
  repairTextItems(items)
  expect(items.map((i) => i.str)).toEqual(["Manual de instruções", "sensor", "Texto normal, ação"])
})
