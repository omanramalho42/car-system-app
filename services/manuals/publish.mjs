/**
 * Cria as tabelas e envia catalog.json ao banco de manuais: `pnpm manuals:publish`.
 * Roda antes de cada build no Vercel. Sem MANUALS_DATABASE_URL, nao faz nada.
 */
import { readFile } from "node:fs/promises"
import { Client } from "pg"

const read = (name) => readFile(new URL(name, import.meta.url), "utf8")
/** Igual a normalizeName em lib/manual/catalog.ts. */
const key = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "")

const connectionString = process.env.MANUALS_DATABASE_URL
if (!connectionString) {
  console.log("MANUALS_DATABASE_URL não definida: o app usa o catálogo que vem com o código.")
} else {
  const { collectedAt, manuals } = JSON.parse(await read("./catalog.json"))
  const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 })
  try {
    await client.connect()
    await client.query("begin")
    // Duas publicacoes ao mesmo tempo esperam uma pela outra.
    await client.query("select pg_advisory_xact_lock(hashtext('manual_sources'))")
    await client.query(await read("./schema.sql"))
    for (const [source, date] of Object.entries(collectedAt)) {
      const { rowCount } = await client.query(
        `insert into manual_collections values ($1, $2)
         on conflict (source) do update set collected_at = excluded.collected_at
         where manual_collections.collected_at < excluded.collected_at`,
        [source, date]
      )
      if (!rowCount) continue
      const rows = manuals
        .filter((m) => m.source === source)
        .map((m) => ({ ...m, make_key: key(m.make), model_key: key(m.model) }))
      await client.query("delete from manual_sources where source = $1", [source])
      await client.query(
        `insert into manual_sources
         select id, source, make, make_key, model, model_key, year, "yearTo", language, country, note, size, url, page
         from jsonb_to_recordset($1::jsonb) as m(
           id text, source text, make text, make_key text, model text, model_key text, year smallint, "yearTo" smallint,
           language text, country text, note text, size bigint, url text, page text)`,
        [JSON.stringify(rows)]
      )
      console.log(`${source}: ${rows.length} manuais no banco`)
    }
    await client.query(
      `delete from manual_requests r where exists (
         select 1 from manual_sources s
         where s.make_key = r.make_key and s.model_key = r.model_key and r.year between s.year_from and s.year_to)`
    )
    await client.query("commit")
  } catch (error) {
    await client.query("rollback").catch(() => {})
    console.error("Banco de manuais não atualizado; o anterior continua valendo.", error)
    // No Vercel isso nao deve impedir a publicacao do site.
    if (!process.env.VERCEL) process.exitCode = 1
  } finally {
    await client.end().catch(() => {})
  }
}
