/** Busca no texto do manual, sem depender de acentos, maiusculas ou idioma do PDF. */

export interface ManualMatch {
  /** Numero da pagina no PDF, a partir de 1. */
  page: number
  score: number
  snippet: { text: string; hit: boolean }[]
}

/** Muitos manuais oficiais so existem em ingles; cada grupo reune termos equivalentes. */
const TERM_GROUPS: string[][] = [
  ["óleo do motor", "engine oil"],
  ["troca de óleo", "oil change", "engine oil"],
  ["óleo", "oil"],
  ["pneu", "pneus", "tire", "tires"],
  ["calibragem", "pressão dos pneus", "tire pressure", "inflation pressure"],
  ["estepe", "spare tire"],
  ["macaco", "jack"],
  ["roda", "rodas", "wheel", "wheels"],
  ["freio", "freios", "brake", "brakes"],
  ["freio de mão", "freio de estacionamento", "parking brake"],
  ["fluido de freio", "brake fluid"],
  ["pastilha de freio", "pastilhas de freio", "brake pad"],
  ["bateria", "battery"],
  ["fusível", "fusíveis", "fuse", "fuses"],
  ["farol", "faróis", "headlight", "headlights"],
  ["farol de neblina", "fog light"],
  ["lâmpada", "lâmpadas", "bulb", "bulbs"],
  ["lanterna traseira", "taillight", "tail light"],
  ["seta", "pisca", "turn signal"],
  ["motor", "engine"],
  ["capô", "hood"],
  ["porta", "portas", "door", "doors"],
  ["porta-malas", "trunk", "tailgate", "liftgate"],
  ["para-brisa", "windshield"],
  ["limpador", "palheta", "wiper"],
  ["vidro", "vidros", "window", "windows"],
  ["retrovisor", "retrovisores", "espelho", "mirror", "mirrors"],
  ["para-choque", "para-choques", "bumper", "bumpers"],
  ["teto", "roof", "sunroof"],
  ["frente", "front"],
  ["traseira", "rear"],
  ["chassi", "chassis", "VIN", "vehicle identification number"],
  ["arrefecimento", "radiador", "coolant", "radiator"],
  ["líquido de arrefecimento", "engine coolant", "coolant"],
  ["filtro de ar", "air filter", "air cleaner"],
  ["filtro", "filter"],
  ["ar-condicionado", "ar condicionado", "air conditioning", "climate control"],
  ["combustível", "gasolina", "fuel", "gasoline"],
  ["tanque", "fuel tank"],
  ["câmbio", "transmissão", "transmission"],
  ["direção", "volante", "steering wheel", "steering"],
  ["cinto de segurança", "seat belt"],
  ["airbag", "air bag", "airbags"],
  ["cadeirinha", "child seat", "child restraint"],
  ["banco", "bancos", "seat", "seats"],
  ["luz de advertência", "luz do painel", "warning light", "indicator"],
  ["painel", "instrument panel", "gauge"],
  ["revisão", "manutenção", "maintenance"],
  ["chave", "key"],
  ["reboque", "guincho", "towing"],
  ["carregamento", "recarga", "charging"],
  ["superaquecimento", "overheating", "overheats"],
  ["vela", "velas", "spark plug", "spark plugs"],
  ["correia", "belt"],
]

/** Um caractere por posicao, para que os indices valham tambem no texto original. */
export function fold(text: string) {
  let out = ""
  for (let i = 0; i < text.length; i++) {
    const c = text[i].normalize("NFD")[0].toLowerCase()
    out += c.length === 1 ? c : text[i]
  }
  return out
}

const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c)

const FOLDED_GROUPS = TERM_GROUPS.map((g) => g.map(fold))
const STOP_WORDS = new Set(["a", "as", "o", "os", "e", "de", "da", "do", "das", "dos", "em", "no", "na", "para", "com", "como", "the", "of", "to", "in", "and"])

/** Variantes de um termo: ele mesmo e os equivalentes no outro idioma. */
function expand(term: string) {
  const variants = new Set([term])
  for (const group of FOLDED_GROUPS) if (group.includes(term)) group.forEach((t) => variants.add(t))
  return [...variants]
}

/** Cada item e uma ideia que precisa aparecer na pagina, com suas variantes. */
export function parseQuery(query: string): string[][] {
  const clean = fold(query).trim().replace(/\s+/g, " ")
  if (!clean) return []
  if (FOLDED_GROUPS.some((g) => g.includes(clean))) return [expand(clean)]
  const words = clean.split(" ")
  const useful = words.filter((w) => !STOP_WORDS.has(w))
  return (useful.length ? useful : words).map(expand)
}

function findTerm(text: string, term: string) {
  const hits: [number, number][] = []
  for (let at = text.indexOf(term); at !== -1; at = text.indexOf(term, at + term.length)) {
    // Comeco de palavra: "oil" nao casa com "foil", mas "freio" casa com "freios".
    if (isWordChar(text[at - 1])) continue
    // Termos curtos exigem a palavra inteira.
    if (term.length <= 3 && isWordChar(text[at + term.length])) continue
    hits.push([at, at + term.length])
  }
  return hits
}

/** Trechos do texto que casam com a busca, sem sobreposicao; null se faltar alguma ideia. */
export function findHits(folded: string, concepts: string[][], requireAll = true) {
  const all: [number, number][] = []
  for (const variants of concepts) {
    const hits = variants.flatMap((v) => findTerm(folded, v))
    if (hits.length === 0 && requireAll) return null
    all.push(...hits)
  }
  all.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const merged: [number, number][] = []
  for (const [start, end] of all) {
    const last = merged[merged.length - 1]
    if (last && start < last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

const SNIPPET_LENGTH = 200

function buildSnippet(text: string, hits: [number, number][]) {
  // Janela com mais ocorrencias.
  let best = 0
  let bestCount = 0
  hits.forEach(([start], i) => {
    const count = hits.slice(i).filter(([, end]) => end <= start + SNIPPET_LENGTH - 50).length
    if (count > bestCount) [best, bestCount] = [i, count]
  })
  let from = Math.max(0, hits[best][0] - 50)
  while (from > 0 && isWordChar(text[from - 1])) from--
  let to = Math.min(text.length, from + SNIPPET_LENGTH)
  while (to < text.length && isWordChar(text[to])) to++

  const parts: { text: string; hit: boolean }[] = []
  let at = from
  if (from > 0) parts.push({ text: "… ", hit: false })
  for (const [start, end] of hits) {
    if (start < from || end > to) continue
    if (start > at) parts.push({ text: text.slice(at, start), hit: false })
    parts.push({ text: text.slice(start, end), hit: true })
    at = end
  }
  parts.push({ text: text.slice(at, to) + (to < text.length ? " …" : ""), hit: false })
  return parts
}

export function searchManual(pages: string[], query: string): ManualMatch[] {
  const concepts = parseQuery(query)
  if (concepts.length === 0) return []
  const matches: ManualMatch[] = []
  pages.forEach((text, i) => {
    const hits = findHits(fold(text), concepts)
    if (!hits?.length) return
    // Sumario e indice repetem os termos com muitas linhas pontilhadas ou numeros; ficam por ultimo.
    const digits = (text.match(/\d+/g)?.length ?? 0) / Math.max(1, text.split(/\s+/).length)
    const isIndex = /\.{5,}|(\. ){5,}/.test(text) || digits > 0.25
    matches.push({
      page: i + 1,
      score: Math.min(hits.length, 12) * (isIndex ? 0.1 : 1),
      snippet: buildSnippet(text, hits),
    })
  })
  return matches.sort((a, b) => b.score - a.score || a.page - b.page)
}
