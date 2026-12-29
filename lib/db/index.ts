import "server-only"
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

type Database = NodePgDatabase<typeof schema>

const globalForDb = globalThis as unknown as { shopDb?: Database }

/** Sem banco, o restante do app continua funcionando e só a área de lojas fica indisponível. */
export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)
}

export function getDb(): Database {
  if (!globalForDb.shopDb) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 })
    // Conexões ociosas encerradas pelo servidor não devem derrubar o processo.
    pool.on("error", (error) => console.error("Conexão ociosa com o banco caiu", error))
    globalForDb.shopDb = drizzle(pool, { schema })
  }
  return globalForDb.shopDb
}
