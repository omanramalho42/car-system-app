import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { partQuerySchema } from "@/lib/parts/offers"
import { isPricewiseConfigured, searchPartPrices } from "@/lib/parts/pricewise"
import { getOwnedShop } from "@/lib/shops/queries"

export const maxDuration = 60

const fail = (error: string, status: number) => Response.json({ error }, { status })

/** Preços da peça em lojas online. Só para donos de loja, porque cada busca pode custar proxy no PriceWise. */
export async function POST(request: Request) {
  if (!isDatabaseConfigured() || !isPricewiseConfigured()) return fail("not configured", 503)
  const body = await request.json().catch(() => null)
  const query = partQuerySchema.safeParse(body)
  if (!query.success) return fail("name, brand and partCode are required", 400)
  const user = await getCurrentUser()
  if (!user || !(await getOwnedShop(String(body.shopId), user.id))) return fail("no access to this shop", 403)

  try {
    return Response.json(await searchPartPrices(query.data))
  } catch (error) {
    console.error("Busca de preço de peça falhou:", error)
    return fail("search failed", 502)
  }
}
