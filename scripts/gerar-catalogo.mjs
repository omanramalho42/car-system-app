/**
 * Gera lib/catalog/brasil.json, a lista de carros vendidos no Brasil segundo a tabela FIPE.
 *
 *   node scripts/gerar-catalogo.mjs caminho/para/db.json
 *
 * - Codigos de marca e modelo: BrasilAPI (https://brasilapi.com.br), consultada na hora.
 * - Anos e precos: copia mensal da tabela FIPE em https://github.com/joaomoraes83-dev/json-fipe.
 *
 * A FIPE lista cada versao separada ("ASX 2.0 16V 4x2 Flex Aut."). Aqui elas sao agrupadas
 * pelo nome do modelo ("ASX"), que e o que a pessoa procura.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { groupVersion, cleanMake } from "./nomes-fipe.mjs"

const source = process.argv[2]
if (!source) {
  console.error("Uso: node scripts/gerar-catalogo.mjs caminho/para/db.json")
  process.exit(1)
}

const API = "https://brasilapi.com.br/api/fipe"
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
/** Na FIPE, 32000 quer dizer "zero km", nao um ano. */
const ZERO_KM = 32000

const squash = (text) => text.replace(/\s+/g, " ").trim()
const monthNumber = (reference) => {
  const [month, year] = reference.split(" de ")
  return Number(year) * 12 + MONTHS.indexOf(month)
}

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url).catch(() => null)
    if (res?.ok) return res.json()
    if (attempt === 4) throw new Error(`${url}: ${res?.status ?? "sem resposta"}`)
    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
  }
}

const rows = JSON.parse(readFileSync(source, "utf8")).veiculos
const latest = Math.max(...rows.map((r) => monthNumber(r.referencia)))
const reference = rows.find((r) => monthNumber(r.referencia) === latest).referencia

/** marca FIPE -> versao -> ano -> preco em reais, ou null quando nao ha preco no mes mais recente. */
const byMake = new Map()
for (const row of rows) {
  const year = Number(row.ano)
  if (year === ZERO_KM) continue
  const versions = byMake.get(row.marca) ?? byMake.set(row.marca, new Map()).get(row.marca)
  const name = squash(row.modelo)
  const years = versions.get(name) ?? versions.set(name, new Map()).get(name)
  if (monthNumber(row.referencia) === latest) years.set(year, Math.round(Number(row.preco) / 100))
  else if (!years.has(year)) years.set(year, null)
}

const fipeMakes = await getJson(`${API}/marcas/v1/carros`)
const makes = new Map()
let withoutCode = 0
const queue = [...fipeMakes]

async function worker() {
  for (let make = queue.shift(); make; make = queue.shift()) {
    const versions = byMake.get(make.nome)
    if (!versions) continue
    const list = await getJson(`${API}/veiculos/v1/carros/${make.valor}`)
    const codes = new Map(list.map((m) => [squash(m.modelo), Number(m.valor)]))
    const name = cleanMake(make.nome)
    const entry = makes.get(name) ?? makes.set(name, { id: Infinity, name, models: new Map() }).get(name)
    entry.id = Math.min(entry.id, Number(make.valor))
    for (const [version, years] of versions) {
      const code = codes.get(version)
      if (!code) {
        withoutCode++
        continue
      }
      const modelName = groupVersion(name, version)
      const key = modelName.toLowerCase()
      const model = entry.models.get(key) ?? entry.models.set(key, { name: modelName, versions: [] }).get(key)
      model.versions.push([code, version, [...years].sort((a, b) => b[0] - a[0])])
    }
  }
}
await Promise.all([worker(), worker(), worker()])

const result = {
  reference,
  makes: [...makes.values()]
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((make) => ({
      id: make.id,
      name: make.name,
      models: [...make.models.values()]
        // O menor codigo entre as versoes identifica o modelo: versoes novas recebem codigos maiores.
        .map((model) => ({ id: Math.min(...model.versions.map((v) => v[0])), ...model }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((model) => ({ ...model, versions: model.versions.sort((a, b) => a[1].localeCompare(b[1], "pt-BR")) })),
    })),
}

const target = new URL("../lib/catalog/brasil.json", import.meta.url)
writeFileSync(target, JSON.stringify(result) + "\n")
const models = result.makes.flatMap((m) => m.models)
console.log(
  `${result.makes.length} marcas, ${models.length} modelos, ${models.flatMap((m) => m.versions).length} versoes, ` +
    `referencia ${reference}; ${withoutCode} versoes sem codigo ficaram de fora`
)
