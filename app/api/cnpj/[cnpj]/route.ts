import { getCurrentUser } from "@/lib/auth"
import { inactiveMessage, lookupCompany, lookupMessages } from "@/lib/shops/cnpj-lookup"

const statusByReason = { invalid: 400, "not-found": 404, unavailable: 503 } as const

export async function GET(_request: Request, { params }: { params: Promise<{ cnpj: string }> }) {
  if (!(await getCurrentUser())) return Response.json({ error: "Entre na sua conta para consultar." }, { status: 401 })
  const result = await lookupCompany((await params).cnpj)
  if (!result.ok) {
    return Response.json({ error: lookupMessages[result.reason] }, { status: statusByReason[result.reason] })
  }
  if (!result.company.active) {
    return Response.json({ error: inactiveMessage(result.company.status) }, { status: 422 })
  }
  return Response.json(result.company)
}
