import { getAuth } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"

async function handler(request: Request) {
  if (!isDatabaseConfigured()) {
    return Response.json({ message: "Login ainda não configurado neste ambiente." }, { status: 503 })
  }
  return getAuth().handler(request)
}

export { handler as GET, handler as POST }
