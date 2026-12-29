import "server-only"
import { Pool } from "pg"
import bundled from "@/services/manuals/catalog.json"
import { findManualSources as findKnownSources, normalizeName, type ManualRequest, type ManualSource } from "./catalog"

/**
 * Servico de manuais: diz onde esta o PDF oficial de cada carro.
 *
 * O catalogo fica num banco so dele (MANUALS_DATABASE_URL). Sem o banco, ou se ele
 * falhar, vale a copia que vem com o codigo, para o usuario nunca ficar sem resposta.
 */

const MAKE_ALIASES: Record<string, string> = {
  vw: "volkswagen",
  vwvolkswagen: "volkswagen",
  gm: "chevrolet",
  gmchevrolet: "chevrolet",
  kiamotors: "kia",
}
/** Nomes comerciais do mesmo carro nas listas de veiculos. */
const MODEL_ALIASES: Record<string, string> = {
  sanderostepway: "stepway",
  dusteroroch: "oroch",
  hb20s: "hb20",
  hb20x: "hb20",
  versavdrive: "vdrive",
}

/** Limite de carros diferentes registrados, para um robo nao encher o banco. */
const MAX_REQUESTS = 20_000

interface ManualRow {
  id: string
  make: string
  model: string
  language: string
  note: string | null
  url: string
}

const globalForManuals = globalThis as unknown as { manualsPool?: Pool }

function getPool() {
  const connectionString = process.env.MANUALS_DATABASE_URL
  if (!connectionString) return null
  if (!globalForManuals.manualsPool) {
    const pool = new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 })
    pool.on("error", (error) => console.error("Conexao ociosa com o banco de manuais caiu", error))
    globalForManuals.manualsPool = pool
  }
  return globalForManuals.manualsPool
}

function vehicleKeys({ makeName, modelName }: ManualRequest) {
  const make = normalizeName(makeName)
  const model = normalizeName(modelName)
  return { make: MAKE_ALIASES[make] ?? make, model: MODEL_ALIASES[model] ?? model }
}

function findBundled({ make, model }: ReturnType<typeof vehicleKeys>, year: number): ManualRow[] {
  return bundled.manuals
    .filter((m) => year >= m.year && year <= m.yearTo && normalizeName(m.make) === make && normalizeName(m.model) === model)
    .map((m) => ({ ...m, note: "note" in m && m.note ? m.note : null }))
}

async function findRows(request: ManualRequest): Promise<ManualRow[]> {
  const keys = vehicleKeys(request)
  const pool = getPool()
  if (pool) {
    try {
      const { rows } = await pool.query<ManualRow>(
        `select id, make, model, language, note, url from manual_sources
         where make_key = $1 and model_key = $2 and $3 between year_from and year_to
         order by year_from desc, note nulls last, id`,
        [keys.make, keys.model, request.year]
      )
      return rows
    } catch (error) {
      console.error("Banco de manuais indisponivel; usando o catalogo do codigo", error)
    }
  }
  return findBundled(keys, request.year)
}

/** Fontes oficiais do manual, com as brasileiras primeiro. */
export async function findManualSources(request: ManualRequest): Promise<ManualSource[]> {
  const rows = await findRows(request)
  return [
    ...rows.map((row) => ({
      id: row.id,
      url: row.url,
      title: `${row.make} ${row.model} ${request.year}`,
      language: row.language as ManualSource["language"],
      note: row.note ?? undefined,
    })),
    ...findKnownSources(request),
  ]
}

/** Anota um carro sem manual, para orientar as proximas buscas. Nunca atrapalha a resposta. */
export async function recordMissingManual({ makeName, modelName, year }: ManualRequest) {
  const { make, model } = vehicleKeys({ makeName, modelName, year })
  if (!make || !model) return
  await getPool()
    ?.query(
      `insert into manual_requests (make_key, model_key, year, make, model)
       select $1, $2, $3::smallint, $4, $5
       where (select count(*) from manual_requests) < ${MAX_REQUESTS}
          or exists (select 1 from manual_requests where make_key = $1 and model_key = $2 and year = $3::smallint)
       on conflict (make_key, model_key, year)
       do update set requests = manual_requests.requests + 1, last_requested_at = now()`,
      [make, model, year, makeName, modelName]
    )
    .catch((error) => console.error("Falha ao anotar o manual procurado", error))
}
