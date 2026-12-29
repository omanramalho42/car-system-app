import data from "./brasil.json"
import { nameKey } from "../names"
import { parseSpecs, type Fuel, type VersionSpecs } from "./specs"

/**
 * Carros vendidos no Brasil, segundo a tabela FIPE. O arquivo e gerado por
 * scripts/gerar-catalogo.mjs. Use so no servidor: a lista inteira passa de 700 KB.
 */

/** [codigo FIPE do modelo, nome da versao, [ano, preco em reais ou null][]] */
type RawVersion = [number, string, [number, number | null][]]
interface RawModel {
  id: number
  name: string
  versions: RawVersion[]
}
interface RawMake {
  id: number
  name: string
  models: RawModel[]
}

const { makes, reference } = data as unknown as { reference: string; makes: RawMake[] }

export interface CatalogModel {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  /** Do mais novo para o mais antigo. */
  years: number[]
  /** Posicao entre os modelos populares, ou null. */
  popularity: number | null
}

export interface CatalogVersion {
  id: number
  name: string
  price: number | null
  specs: VersionSpecs
}

export interface CatalogDetails extends Omit<CatalogModel, "popularity"> {
  year: number
  /** Mes da tabela FIPE de onde vem os precos. */
  reference: string
  versions: CatalogVersion[]
}

/** Ordem inicial da lista. E uma selecao nossa, nao um ranking de vendas. */
const popularModels = [
  "Fiat Strada", "Volkswagen Polo", "Chevrolet Onix", "Hyundai HB20", "Fiat Argo", "Volkswagen T-Cross",
  "Hyundai Creta", "Chevrolet Tracker", "Fiat Mobi", "Jeep Compass", "Volkswagen Saveiro", "Fiat Toro",
  "Honda HR-V", "Nissan Kicks", "Toyota Corolla Cross", "Volkswagen Nivus", "Jeep Renegade", "Toyota Corolla",
  "Renault Kwid", "Fiat Fastback", "Chevrolet Onix Plus", "Toyota Hilux", "Fiat Pulse", "Fiat Cronos",
  "Ford Ranger", "Chevrolet S10", "Volkswagen Gol", "Fiat Palio", "Fiat Uno", "Ford Ka", "Ford EcoSport",
  "Honda Civic", "Honda City", "Honda Fit", "Renault Duster", "Renault Sandero", "Renault Logan",
  "Volkswagen Fox", "Volkswagen Virtus", "Volkswagen Voyage", "Volkswagen up!", "Ford Fiesta",
  "Chevrolet Celta", "Chevrolet Corsa", "Chevrolet Prisma", "Chevrolet Spin", "Chevrolet Cruze",
  "Hyundai HB20S", "Hyundai Tucson", "Toyota Etios", "Toyota Yaris", "Fiat Siena", "Citroën C3",
  "Peugeot 208", "Peugeot 2008", "Mitsubishi ASX", "Mitsubishi L200 Triton", "Mitsubishi Outlander",
  "BYD Dolphin", "BYD Dolphin Mini", "BYD Song Plus", "GWM Haval H6", "Caoa Chery Tiggo 7",
  "Caoa Chery Tiggo 5x", "Caoa Chery Tiggo 8",
]
const popularity = new Map(popularModels.map((name, index) => [nameKey(name), index]))

function toModel(make: RawMake, model: RawModel, versions = model.versions): CatalogModel {
  return {
    makeId: make.id,
    makeName: make.name,
    modelId: model.id,
    modelName: model.name,
    years: [...new Set(versions.flatMap((v) => v[2].map(([year]) => year)))].sort((a, b) => b - a),
    popularity: popularity.get(nameKey(make.name + model.name)) ?? null,
  }
}

export function listMakes() {
  return makes.map(({ id, name }) => ({ id, name }))
}

export function searchModels(query: { makes?: string[]; search?: string; year?: number; fuel?: Fuel }) {
  const wanted = new Set(query.makes?.map(nameKey))
  // Cada palavra precisa aparecer: "toro diesel" nao pode trazer todos os Fiat.
  const words = (query.search ?? "").split(/\s+/).map(nameKey).filter(Boolean)
  // Quem digita "gol" quer o Gol, nao toda versao com essas letras no meio do nome.
  const matchesName = (make: RawMake, model: RawModel) => {
    const tokens = `${make.name} ${model.name}`.split(/\s+/).map(nameKey)
    return words.every((word) => tokens.some((token) => token.startsWith(word)))
  }
  const byName = words.length > 0 && makes.some((make) => make.models.some((model) => matchesName(make, model)))
  const results: CatalogModel[] = []
  for (const make of makes) {
    if (wanted.size > 0 && !wanted.has(nameKey(make.name))) continue
    for (const model of make.models) {
      if (byName && !matchesName(make, model)) continue
      const name = nameKey(make.name + model.name)
      const versions = model.versions.filter(([, version, years]) => {
        if (query.year && !years.some(([year]) => year === query.year)) return false
        if (query.fuel && parseSpecs(version).fuel !== query.fuel) return false
        if (words.length === 0 || byName) return true
        const text = name + nameKey(version)
        return words.every((word) => text.includes(word))
      })
      if (versions.length > 0) results.push(toModel(make, model, versions))
    }
  }
  return results
}

/** Aceita os codigos do catalogo ou os nomes, para carros salvos com a base antiga. */
export function getDetails(query: {
  makeId?: number
  modelId?: number
  make?: string
  model?: string
  year: number
}): CatalogDetails | null {
  const make = makes.find((m) => (query.make ? nameKey(m.name) === nameKey(query.make) : m.id === query.makeId))
  const model = make?.models.find((m) =>
    query.model ? nameKey(m.name) === nameKey(query.model) : m.id === query.modelId
  )
  if (!make || !model) return null
  const versions = model.versions.flatMap(([id, name, years]) => {
    const match = years.find(([year]) => year === query.year)
    return match ? [{ id, name, price: match[1], specs: parseSpecs(name) }] : []
  })
  if (versions.length === 0) return null
  const { popularity: _, ...rest } = toModel(make, model)
  return { ...rest, year: query.year, reference, versions }
}
