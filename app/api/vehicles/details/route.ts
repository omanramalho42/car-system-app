import { NextRequest, NextResponse } from "next/server"
import { getDetails } from "@/lib/catalog"

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const details = getDetails({
    makeId: Number(params.get("makeId")),
    modelId: Number(params.get("modelId")),
    make: params.get("make") ?? undefined,
    model: params.get("model") ?? undefined,
    year: Number(params.get("year")),
  })
  if (!details) return NextResponse.json({ error: "Vehicle not found" }, { status: 404 })
  return NextResponse.json(details)
}
