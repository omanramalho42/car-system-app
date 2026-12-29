// Aplica as migrações pendentes antes de cada publicação. Sem banco no ambiente, não faz nada.
import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Client } from "pg"

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.log("DATABASE_URL não definida: migrações ignoradas.")
} else {
  const client = new Client({ connectionString })
  await client.connect()
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" })
    console.log("Migrações aplicadas.")
  } finally {
    await client.end()
  }
}
