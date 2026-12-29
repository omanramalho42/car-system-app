import "server-only"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { nextCookies } from "better-auth/next-js"
import { headers } from "next/headers"
import { cache } from "react"
import { getDb, isDatabaseConfigured } from "@/lib/db"
import * as schema from "@/lib/db/schema"

/** Só os endereços deste projeto: um curinga em vercel.app aceitaria sites de outras pessoas. */
function allowedHosts() {
  return [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ...(process.env.APP_HOSTS?.split(",").map((host) => host.trim()) ?? []),
    ...(process.env.VERCEL ? [] : ["localhost:*", "127.0.0.1:*"]),
  ].filter((host): host is string => Boolean(host))
}

function createAuth() {
  return betterAuth({
    baseURL: { allowedHosts: allowedHosts(), protocol: process.env.VERCEL ? "https" : "auto" },
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: true },
    rateLimit: { storage: "database" },
    plugins: [nextCookies()],
  })
}

let instance: ReturnType<typeof createAuth> | undefined

export function getAuth() {
  instance ??= createAuth()
  return instance
}

export const getCurrentUser = cache(async () => {
  if (!isDatabaseConfigured()) return null
  const session = await getAuth().api.getSession({ headers: await headers() })
  return session?.user ?? null
})
