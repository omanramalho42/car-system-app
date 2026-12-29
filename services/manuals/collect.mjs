/**
 * Monta o catalogo de manuais a partir das paginas publicas das montadoras no Brasil.
 *
 *   node services/manuals/collect.mjs            le as paginas, confere cada PDF e grava catalog.json
 *   node services/manuals/collect.mjs fiat jeep  atualiza so estas marcas
 *
 * So guarda o endereco do PDF; o arquivo continua no site da montadora. Sites que
 * recusam acesso automatico (Ford, Honda, Toyota) ou que proibem a coleta nos termos
 * de uso (OpinAutos) ficam de fora de proposito.
 */
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"

const OUTPUT = new URL("./catalog.json", import.meta.url)
const HEADERS = { "User-Agent": "AutoGestManuais/1.0" }
const CONCURRENCY = 10
/** Acima disso o arquivo e uma digitalizacao pesada demais para o aparelho do usuario. */
const MAX_SIZE = 150 * 1024 * 1024
const THIS_YEAR = new Date().getFullYear()

async function request(url, init) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: HEADERS, signal: AbortSignal.timeout(30_000) })
      if (res.status < 500 || attempt === 3) return res
    } catch (error) {
      if (attempt === 3) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
  }
}

async function getText(url) {
  const res = await request(url)
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`)
  return res.text()
}

async function mapLimit(items, fn) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const i = next++
        results[i] = await fn(items[i])
      }
    })
  )
  return results
}

const ENTITIES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " }
const ACCENTS = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", cedil: "\u0327", uml: "\u0308" }
const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z])(acute|grave|circ|tilde|cedil|uml);/gi, (_, c, n) => (c + ACCENTS[n]).normalize("NFC"))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
const clean = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()

/** Transforma a pagina numa lista em ordem: textos soltos e links { href, text }. */
function outline(html, base) {
  const body = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "")
  const items = []
  const addText = (chunk) => {
    for (const line of chunk.split(/<(?:\/?(?:h\d|p|li|ul|div|tr|td|button|option)|br)\b[^>]*>/i)) {
      const text = clean(line)
      if (text) items.push({ text })
    }
  }
  let last = 0
  for (const m of body.matchAll(/<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    addText(body.slice(last, m.index))
    last = m.index + m[0].length
    let href
    try {
      href = new URL(decode(m[1]), base).href
    } catch {
      continue
    }
    items.push({ href, text: clean(m[2]) })
  }
  addText(body.slice(last))
  return items
}

const isPdf = (href) => /\.pdf(\?|$)/i.test(href)

// ---------------------------------------------------------------- Chevrolet

async function chevrolet() {
  const page = "https://www.chevrolet.com.br/servicos/manuais"
  const entries = []
  let model
  let year
  for (const { href, text } of outline(await getText(page), page)) {
    if (!href) {
      if (/^20\d\d$/.test(text)) year = Number(text)
      else {
        model = text
        year = undefined
      }
    } else if (isPdf(href) && year && /^manual do propriet/i.test(text)) {
      entries.push({ make: "Chevrolet", model: model.replace(/ RS$/, ""), year, url: href, page })
    }
  }
  return entries
}

// ------------------------------------------------------------------ Renault

const RENAULT = {
  kwid: "Kwid", kardian: "Kardian", koleos: "Koleos", boreal: "Boreal", duster: "Duster", oroch: "Oroch",
  logan: "Logan", captur: "Captur", stepway: "Stepway", sandero: "Sandero", "sandero-rs": "Sandero RS",
  clio: "Clio", fluence: "Fluence", "kwid-e-tech": "Kwid E-Tech", "megane-e-tech": "Megane E-Tech",
  kangoo: "Kangoo", zoe: "Zoe", master: "Master",
}

async function renault() {
  const pages = await mapLimit(Object.entries(RENAULT), async ([slug, model]) => {
    const page = `https://www.renault.com.br/manuais/${slug}.html`
    const entries = []
    let year
    let label = ""
    for (const { href, text } of outline(await getText(page), page)) {
      if (!href) {
        const heading = text.match(/^manuais\s+(20\d\d)$/i)
        if (heading) year = Number(heading[1])
        label = text
      } else if (isPdf(href)) {
        const file = href.split("/").at(-1) + href.split("/").at(-2)
        if (year && /^manual do propriet[aá]rio completo$/i.test(label) && !/catalogo/i.test(file)) {
          entries.push({ make: "Renault", model, year, url: href, page })
        }
        label = ""
      }
    }
    return entries
  })
  return pages.flat()
}

// ------------------------------------------------------------------- Nissan

const NISSAN = {
  "novo-kicks": "Kicks", kicks: "Kicks", "kicks-play": "Kicks Play", kait: "Kait",
  "novo-nissan-versa": "Versa", versa: "Versa", "v-drive": "V-Drive", sentra: "Sentra", frontier: "Frontier",
  march: "March", "march-active": "March Active", livina: "Livina", "grand-livina": "Grand Livina",
  "x-gear": "Livina X-Gear", "tiida-hatch": "Tiida", "tiida-sedan": "Tiida Sedan", altima: "Altima",
  pathfinder: "Pathfinder", leaf: "Leaf", "gt-r": "GT-R", "350z": "350Z",
}

async function nissan() {
  const pages = await mapLimit(Object.entries(NISSAN), async ([slug, model]) => {
    const page = `https://www.nissan.com.br/servicos/manuais/${slug}.html`
    const entries = []
    let year
    for (const { href, text } of outline(await getText(page), page)) {
      if (!href && /^(19|20)\d\d$/.test(text)) year = Number(text)
      else if (href && isPdf(href) && year && /^manual d[oe] propriet[aá]rio/i.test(text)) {
        // O primeiro do ano e o manual completo; os seguintes sao complementos.
        if (!entries.some((e) => e.year === year)) entries.push({ make: "Nissan", model, year, url: href, page })
      }
    }
    return entries
  })
  return pages.flat()
}

// --------------------------------------------------------------- Volkswagen

/** Versoes que tem manual proprio, mas aparecem com o nome curto na lista de veiculos. */
const VW_FAMILY = { "Tiguan Allspace": "Tiguan", "Tiguan R-Line": "Tiguan", "Tiguan Allspace R-Line": "Tiguan", "Jetta GLI": "Jetta", "Golf GTI": "Golf" }

async function volkswagen() {
  const page = "https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/manuais-e-garantia/manuais.html"
  const entries = []
  for (const { href, text } of outline(await getText(page), page)) {
    if (!href || !isPdf(href)) continue
    const label = text.replace(/^faz o download de um arquivo\s*/i, "")
    if (/suplemento|r[aá]dio|garantia|guia|media plus/i.test(label)) continue
    const m = label.match(/^(?:manual\s+)?(?:novo\s+)?(.+?)\s+(20\d\d)\b(.*)$/i)
    // Sem o ano no nome nao da para saber a que carro o arquivo serve.
    if (!m) continue
    const [, model, year, rest] = m
    const since = rest.match(/v[aá]lido [aà] partir de (\d\d\/\d\d\/\d{4})/i)?.[1] ?? rest.match(/(\d\d\/\d\d\/\d{4})/)?.[1]
    entries.push({
      make: "Volkswagen",
      model,
      year: Number(year),
      url: href,
      page,
      ...(since && { note: `Para carros fabricados a partir de ${since}` }),
    })
  }
  for (const e of [...entries]) {
    const family = VW_FAMILY[e.model]
    if (family && !entries.some((o) => o.model === family && o.year === e.year)) {
      entries.push({ ...e, model: family, note: `Edição do ${e.model}` })
    }
  }
  return entries
}

// ------------------------------------------------------------- Fiat e Jeep

/**
 * As paginas de manuais da Fiat e da Jeep montam a lista no navegador, mas os PDFs
 * seguem um padrao de endereco: <codigo do modelo>/<ano-modelo>/<arquivo>.
 */
const STELLANTIS = [
  {
    make: "Fiat",
    page: "https://servicos.fiat.com.br/manuais.html",
    base: "https://www.fiat.com.br/content/dam/fiat/products/handbooks",
    models: {
      "Toro": 226, "Strada": 281, "Argo": 358, "Cronos": 359, "Mobi": 341, "Pulse": 363, "Fastback": 376,
      "Titano": 579, "Uno": 195, "Palio": 196, "Grand Siena": 197, "Punto": 118, "Linea": 110, "Idea": 135,
      "Bravo": 198, "Doblò": 119,
    },
  },
  {
    make: "Jeep",
    page: "https://www.jeep.com.br/proprietarios/manuais.html",
    base: "https://www.jeep.com.br/content/dam/jeep/products/handbooks",
    models: { "Renegade": 611, "Compass": 675, "Commander": 671 },
  },
]

async function stellantis(brand) {
  const { make, page, base, models } = STELLANTIS.find((b) => b.make === brand)
  const candidates = Object.entries(models).flatMap(([model, code]) => {
    const slug = model.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ /g, "-")
    const upper = slug.toUpperCase()
    return Array.from({ length: THIS_YEAR + 1 - 2014 + 1 }, (_, i) => 2014 + i).map((year) => ({
      make,
      model,
      year,
      page,
      // fabricacao_modelo, do mais especifico ao mais antigo
      urls: [
        `MANUAIS-DE-BORDO_${upper}_${year - 1}-${year}`,
        `MANUAIS-DE-BORDO-${upper}_${year - 1}-${year}`,
        `handbook-${slug}-${year}_${year}`,
        `handbook-${slug}-${year - 1}_${year}`,
        `handbook-${year}-${slug}`,
        `handbook-${slug}-${year}`,
      ].map((file) => `${base}/${code}/${year}/${file}.pdf`),
    }))
  })
  const found = await mapLimit(candidates, async ({ urls, ...entry }) => {
    for (const url of urls) {
      const info = await inspect(url)
      if (info) return { ...entry, url, ...info }
    }
  })
  return found.filter(Boolean)
}

// --------------------------------------------------------------------- Kia

async function kia() {
  const page = "https://www.kia.com.br/manual-do-proprietario"
  const links = new Map()
  let url
  for (const { href, text } of outline(await getText(page), page)) {
    // A pagina mistura dois enderecos do mesmo armazenamento; o da marca basta.
    if (href) url = isPdf(href) ? href.replace("kiasite.blob.core.windows.net", "kiasiteblob.kia.com.br") : undefined
    // O nome e o ano vem quebrados em varios pedacos, dentro e depois do link.
    if (url) links.set(url, `${links.get(url) ?? ""} ${text}`)
  }
  const entries = []
  for (const [url, raw] of links) {
    const label = raw.replace(/[➲\s]+/g, " ").trim()
    const m = label.match(/^(.+?)\s*[-–]\s*(?:a partir do modelo (\d{4})(?: at[eé] (\d{4}))?|modelos (\d{4}) e (\d{4}))/i)
    if (!m) continue
    const model = m[1].replace(/\bE V5\b/, "EV5").replace(/CARNIVA L/, "CARNIVAL").replace(/ M?HEV$/, "")
    entries.push({ make: "Kia", model: title(model), year: Number(m[2] ?? m[4]), yearTo: Number(m[3] ?? m[5]) || undefined, url, page })
  }
  // "A partir de" vale ate a proxima edicao do mesmo modelo.
  for (const e of entries) {
    const next = Math.min(...entries.filter((o) => o.model === e.model && o.year > e.year).map((o) => o.year))
    e.yearTo ??= Number.isFinite(next) ? next - 1 : THIS_YEAR + 1
  }
  return entries
}

const title = (s) => (/^(EV|RIO$)/.test(s) ? s.replace(/^RIO$/, "Rio") : s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()))

// --------------------------------------------------------------------- BYD

async function byd() {
  const page = "https://www.byd.com/br/manual-proprietario"
  const html = await getText(page)
  const block = html.match(/var serviceData\s*=\s*(\[[\s\S]*?\n?\])\s*<\/script>/)?.[1] ?? ""
  return [...block.matchAll(/\{([^{}]*)\}/g)].flatMap(([, body]) => {
    const field = (name) => body.match(new RegExp(`'${name}':\`([^\`]*)\``))?.[1] ?? ""
    if (!/^manual do propriet/i.test(field("pdfTitle"))) return []
    const [from, to] = field("year").split("/").map(Number)
    return {
      make: "BYD",
      model: field("vehicleType").replace(/^BYD\s+/, ""),
      // "Todos": a marca chegou ao Brasil com carros de passeio em 2022.
      year: from || 2022,
      yearTo: to || THIS_YEAR + 1,
      url: new URL(field("pdfPath"), page).href,
      page,
    }
  })
}

// ------------------------------------------------------ Hyundai e Citroen

/** Arquivos oficiais cuja pagina nao informa o ano; o ano vem da edicao impressa no proprio PDF. */
async function curated(make) {
  const list = JSON.parse(await readFile(new URL("./curated.json", import.meta.url), "utf8"))
  return list.filter((e) => e.make === make)
}

// --------------------------------------------------------------------------

const inspected = new Map()
/** Confere se o endereco ainda devolve um PDF. */
function inspect(url) {
  if (!inspected.has(url)) {
    inspected.set(
      url,
      request(url, { method: "HEAD" }).then(
        (res) => {
          const type = res.headers.get("content-type") ?? ""
          if (!res.ok || !/pdf|octet-stream/i.test(type)) return null
          const size = Number(res.headers.get("content-length"))
          if (size > MAX_SIZE) return null
          return size ? { size } : {}
        },
        () => null
      )
    )
  }
  return inspected.get(url)
}

const collectors = {
  chevrolet, renault, nissan, volkswagen, kia, byd,
  fiat: () => stellantis("Fiat"),
  jeep: () => stellantis("Jeep"),
  hyundai: () => curated("Hyundai"),
  citroen: () => curated("Citroën"),
}

const wanted = process.argv.slice(2)
const unknown = wanted.filter((name) => !collectors[name])
if (unknown.length) {
  console.error(`Marca desconhecida: ${unknown.join(", ")}. Use: ${Object.keys(collectors).join(", ")}`)
  process.exit(1)
}

const previous = await readFile(OUTPUT, "utf8").then(JSON.parse, () => ({ collectedAt: {}, manuals: [] }))
const collectedAt = { ...previous.collectedAt }
const names = wanted.length ? wanted : Object.keys(collectors)
const catalog = []
let failed = false
for (const name of Object.keys(collectors)) {
  const old = previous.manuals.filter((e) => e.source === name)
  if (!names.includes(name)) {
    catalog.push(...old)
    continue
  }
  try {
    const found = await collectors[name]()
    const checked = await mapLimit(found, async (e) => {
      const info = await inspect(e.url)
      return info && { source: name, language: "pt", country: "BR", ...e, yearTo: e.yearTo ?? e.year, ...info }
    })
    const valid = checked.filter(Boolean)
    const unique = [...new Map(valid.map((e) => [`${e.model}|${e.year}|${e.url}`, e])).values()]
    // Se a pagina mudou de formato, e melhor manter o que ja funcionava.
    if (unique.length < old.length / 2) throw new Error(`so ${unique.length} manuais, antes eram ${old.length}`)
    console.log(`${name}: ${unique.length} manuais (${found.length - valid.length} links sem PDF)`)
    catalog.push(...unique)
    collectedAt[name] = new Date().toISOString()
  } catch (error) {
    failed = true
    console.error(`${name}: mantido como estava. ${error.message}`)
    catalog.push(...old)
  }
}

const manualId = (e) => createHash("sha256").update([e.make, e.model, e.year, e.url].join("|")).digest("hex").slice(0, 16)
const order = ["id", "source", "make", "model", "year", "yearTo", "language", "country", "note", "size", "url", "page"]
const rows = catalog
  .map((e) => ({ ...e, id: manualId(e) }))
  .sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model) || a.year - b.year || a.id.localeCompare(b.id))
  .map((e) => `    ${JSON.stringify(Object.fromEntries(order.filter((k) => e[k] !== undefined).map((k) => [k, e[k]])))}`)
await writeFile(
  OUTPUT,
  `{\n  "collectedAt": ${JSON.stringify(collectedAt)},\n  "manuals": [\n${rows.join(",\n")}\n  ]\n}\n`
)
console.log(`Total: ${rows.length}`)
process.exitCode = failed ? 1 : 0
