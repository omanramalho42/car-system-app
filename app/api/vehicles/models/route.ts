import { NextRequest, NextResponse } from "next/server"
import { searchModels } from "@/lib/catalog"
import { fuels } from "@/lib/catalog/specs"

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  return NextResponse.json(
    searchModels({
      makes: params.getAll("make"),
      search: params.get("search") ?? undefined,
      year: Number(params.get("year")) || undefined,
      fuel: fuels.find((fuel) => fuel === params.get("fuel")),
    })
  )
}
