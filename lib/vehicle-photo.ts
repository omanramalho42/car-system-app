import { msg } from "@/lib/i18n/translator"

/**
 * Looks up a real, freely licensed photo of a vehicle on Wikimedia.
 *
 * 1. Wikimedia Commons, for a file named "<year> <make> <model> ...": a photo of that model year.
 * 2. The lead image of the model's Wikipedia article: right model, possibly another year or trim.
 *
 * This runs in the browser on purpose. Wikimedia limits requests per IP address, so each
 * visitor has their own allowance instead of everyone sharing the server's.
 */

export interface VehiclePhoto {
  /** About 500px wide, for cards. */
  url: string
  /** About 960px wide, for the detail page. */
  largeUrl: string
  /** "year": the photo is of this model year. "model": it may show another year or trim. */
  match: "year" | "model"
  author: string
  license: string
  sourceUrl: string
}

interface ImageInfo {
  url: string
  thumburl?: string
  width: number
  mime: string
  descriptionurl: string
  extmetadata?: Record<string, { value: unknown } | undefined>
}

interface WikiPage {
  title: string
  index?: number
  pageimage?: string
  imageinfo?: ImageInfo[]
}

interface QueryResult {
  pages?: WikiPage[]
  normalized?: { from: string; to: string }[]
  redirects?: { from: string; to: string }[]
}

const COMMONS_API = "https://commons.wikimedia.org/w/api.php"
const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
// Wikimedia only serves a fixed set of thumbnail widths; 500 and 960 are in it.
const CARD_WIDTH = 500
const LARGE_WIDTH = 960
// Wikimedia asks clients to keep at most 3 requests in flight.
const MAX_CONCURRENT = 3
const MAX_ATTEMPTS = 4
const DEFAULT_RETRY_SECONDS = 5
const MAX_RETRY_SECONDS = 60

const ACRONYM_MAKES = new Set(["bmw", "gmc", "byd", "mg", "ktm", "bsa"])

const NOT_THE_CAR =
  /\b(interior|dash|dashboard|cockpit|engine|motor|badge|emblem|logo|wheel|rim|seats?|trunk|cargo|gauge|cluster|steering|infotainment|headlight|taillight|crash|wreck|race|racing|nascar|police|taxi)\b/
const OTHER_VARIANT = /\b(cross|hatchback|wagon|coupe|convertible|cabriolet|concept|sport|touring|courier|custom|connect|gr|type r)\b/

export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function containsPhrase(text: string, phrase: string) {
  return ` ${normalize(text)} `.includes(` ${normalize(phrase)} `)
}

/** vPIC returns makes in capitals ("TOYOTA"), while article titles are case-sensitive. */
function formatMake(make: string) {
  return make.toLowerCase().replace(/[a-z0-9]+/g, (word) =>
    ACRONYM_MAKES.has(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)
  )
}

/** Higher is better; null means the file should not be used. */
export function scoreFile(title: string, make: string, model: string, year: number) {
  if (!containsPhrase(title, `${year} ${make} ${model}`)) return null
  const name = normalize(title)
  // Words that are part of the model's own name must not count against it.
  const rest = ` ${name} `.replace(` ${normalize(model)} `, " ")
  if (NOT_THE_CAR.test(rest)) return null
  let score = 0
  if (/\bfront\b/.test(rest)) score += 3
  if (/\b(rear|back)\b/.test(rest)) score -= 4
  if (OTHER_VARIANT.test(rest)) score -= 6
  return score
}

let active = 0
let pausedUntil = 0
const waiting: (() => void)[] = []

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The latest request goes first, so the page being viewed is not stuck behind earlier ones. */
async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve))
  else active++
  try {
    return await task()
  } finally {
    const next = waiting.pop()
    if (next) next()
    else active--
  }
}

async function request(url: string) {
  for (let attempt = 1; ; attempt++) {
    // A rate limit answer to one request pauses all of them.
    while (pausedUntil > Date.now()) await sleep(pausedUntil - Date.now())
    // Wikimedia's rate limit answer has no CORS headers, so the browser reports it as a
    // TypeError, the same as a network failure.
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) }).catch((error) => {
      if (error instanceof TypeError && navigator.onLine) return null
      throw error
    })
    if (res?.ok) return res.json()
    const canRetry = !res || res.status === 429 || res.status === 503
    if (!canRetry || attempt === MAX_ATTEMPTS) {
      throw new Error(`Wikimedia request failed: ${res?.status ?? "no response"}`)
    }
    const seconds = Number(res?.headers.get("Retry-After")) || DEFAULT_RETRY_SECONDS * attempt
    pausedUntil = Math.max(pausedUntil, Date.now() + Math.min(seconds, MAX_RETRY_SECONDS) * 1000)
  }
}

async function query(api: string, params: Record<string, string>): Promise<QueryResult> {
  const search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    ...params,
  })
  const data = await withSlot(() => request(`${api}?${search}`))
  if (data.error) throw new Error(`Wikimedia error: ${data.error.code}`)
  return data.query ?? {}
}

const IMAGE_INFO_PARAMS = {
  prop: "imageinfo",
  iiprop: "url|size|mime|extmetadata",
  iiurlwidth: String(CARD_WIDTH),
  iiextmetadatafilter: "Artist|LicenseShortName",
}

function plainText(value: unknown) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
}

function toPhoto(page: WikiPage, match: VehiclePhoto["match"]): VehiclePhoto | null {
  const info = page.imageinfo?.[0]
  if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime)) return null
  const url = info.thumburl || info.url
  return {
    url,
    largeUrl:
      info.width > LARGE_WIDTH ? url.replace(`/${CARD_WIDTH}px-`, `/${LARGE_WIDTH}px-`) : info.url,
    match,
    author: plainText(info.extmetadata?.Artist?.value) || msg("Autor desconhecido"),
    license: plainText(info.extmetadata?.LicenseShortName?.value),
    sourceUrl: info.descriptionurl,
  }
}

async function findOnCommons(make: string, model: string, year: number) {
  const { pages = [] } = await query(COMMONS_API, {
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "30",
    gsrsearch: `intitle:"${year} ${make} ${model}" filetype:bitmap`,
    ...IMAGE_INFO_PARAMS,
  })
  const ranked = pages
    .map((page) => ({ page, score: scoreFile(page.title, make, model, year) }))
    .filter((c): c is { page: WikiPage; score: number } => c.score !== null)
    .sort((a, b) => b.score - a.score || (a.page.index ?? 0) - (b.page.index ?? 0))

  for (const { page } of ranked) {
    const photo = toPhoto(page, "year")
    if (photo) return photo
  }
  return null
}

/** Article titles to try, most specific first. */
function articleTitles(make: string, model: string) {
  const models = [model]
  const words = model.split(" ")
  // "A8 L" and "R 1250 GS Adventure" are covered by the articles "A8" and "R 1250 GS".
  if (words.length > 1) models.push(words.slice(0, -1).join(" "))
  // BMW badges such as "330i" and "M850i" belong to the 3 Series and 8 Series.
  const series = normalize(make) === "bmw" && model.match(/^M?([1-8])\d\d[a-z]+$/i)
  if (series) models.push(`${series[1]} Series`)
  return models.map((name) => `${formatMake(make)} ${name}`)
}

async function findOnWikipedia(make: string, model: string) {
  const imageParams = { prop: "pageimages", piprop: "name", pilicense: "free" }
  const isModelArticle = (page?: WikiPage) =>
    !!page?.pageimage &&
    containsPhrase(page.title, make) &&
    normalize(page.title) !== normalize(make) &&
    !page.title.startsWith("List of")

  const titles = articleTitles(make, model)
  const exact = await query(WIKIPEDIA_API, {
    titles: titles.join("|"),
    redirects: "1",
    ...imageParams,
  })
  const follow = (title: string) => {
    const normalized = exact.normalized?.find((n) => n.from === title)?.to ?? title
    return exact.redirects?.find((r) => r.from === normalized)?.to ?? normalized
  }
  let article = titles
    .map((title) => exact.pages?.find((page) => page.title === follow(title)))
    .find(isModelArticle)

  if (!article) {
    const { pages = [] } = await query(WIKIPEDIA_API, {
      generator: "search",
      gsrlimit: "5",
      gsrsearch: `${make} ${model}`,
      ...imageParams,
    })
    article = pages
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      .find((p) => p.pageimage && containsPhrase(p.title, `${make} ${model}`))
  }
  if (!article?.pageimage) return null

  const { pages: files = [] } = await query(WIKIPEDIA_API, {
    titles: `File:${article.pageimage}`,
    ...IMAGE_INFO_PARAMS,
  })
  return files[0] ? toPhoto(files[0], "model") : null
}

async function findVehiclePhoto(make: string, model: string, year: number) {
  // Quotes would end the search phrase early, and "|" separates titles in the API.
  // vPIC adds notes to some names, such as "Prius Prime (PHEV)".
  const clean = (text: string) =>
    text.replace(/\([^)]*\)/g, " ").replace(/["|]/g, " ").replace(/\s+/g, " ").trim()
  const cleanMake = clean(make)
  const cleanModel = clean(model)
  return (
    (await findOnCommons(cleanMake, cleanModel, year)) ??
    (await findOnWikipedia(cleanMake, cleanModel))
  )
}

const STORAGE_KEY = "autogest_vehicle_photos"
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

type Stored = Record<string, { photo: VehiclePhoto | null; savedAt: number }>

function readStored(): Stored {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")
  } catch {
    return {}
  }
}

function store(key: string, photo: VehiclePhoto | null) {
  const now = Date.now()
  const fresh = Object.entries(readStored()).filter(([, e]) => now - e.savedAt < MAX_AGE_MS)
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...Object.fromEntries(fresh), [key]: { photo, savedAt: now } })
    )
  } catch {
    // Storage is full or blocked: the photo is just looked up again next time.
  }
}

const pending = new Map<string, Promise<VehiclePhoto | null>>()

export function vehiclePhotoKey(make: string, model: string, year: number) {
  return `${normalize(make)}|${normalize(model)}|${year}`
}

/** Finds the photo once per vehicle and remembers it in this browser for 30 days. */
export function loadVehiclePhoto(make: string, model: string, year: number) {
  const key = vehiclePhotoKey(make, model, year)
  const stored = readStored()[key]
  if (stored && Date.now() - stored.savedAt < MAX_AGE_MS) return Promise.resolve(stored.photo)

  const inProgress = pending.get(key)
  if (inProgress) return inProgress

  const lookup = findVehiclePhoto(make, model, year)
    .then((photo) => {
      store(key, photo)
      return photo
    })
    .finally(() => pending.delete(key))
  pending.set(key, lookup)
  return lookup
}
