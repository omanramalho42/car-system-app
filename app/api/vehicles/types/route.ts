import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const make = searchParams.get("make")

  if (!make) {
    return NextResponse.json({ error: "Make is required" }, { status: 400 })
  }

  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/GetVehicleTypesForMake/${encodeURIComponent(make)}?format=json`,
      { next: { revalidate: 86400 } }
    )
    const data = await res.json()
    const types =
      data.Results?.map((t: { VehicleTypeId: number; VehicleTypeName: string }) => ({
        id: t.VehicleTypeId,
        name: t.VehicleTypeName,
      })) ?? []
    return NextResponse.json(types)
  } catch {
    return NextResponse.json([], { status: 500 })
  }
}
