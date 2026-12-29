import { after, NextRequest, NextResponse } from "next/server"
import { parseManualRequest } from "@/lib/manual/request"
import { findManualSources, recordMissingManual } from "@/lib/manual/service"

/** GET /api/manuals?make=Fiat&model=Toro&year=2020: fontes oficiais do manual deste carro. */
export async function GET(request: NextRequest) {
  const vehicle = parseManualRequest(request.nextUrl.searchParams)
  if (!vehicle) return NextResponse.json({ error: "make, model and year are required" }, { status: 400 })

  const sources = await findManualSources(vehicle)
  if (sources.length === 0) {
    after(() => recordMissingManual(vehicle))
    return NextResponse.json({ sources }, { headers: { "Cache-Control": "private, max-age=300" } })
  }
  return NextResponse.json({ sources }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" } })
}
