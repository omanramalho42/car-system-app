import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const make = searchParams.get("make")
  const year = searchParams.get("year")
  const vehicleType = searchParams.get("vehicleType")

  if (!make) {
    return NextResponse.json({ error: "Make is required" }, { status: 400 })
  }

  let url = `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/${encodeURIComponent(make)}`
  if (year) url += `/modelyear/${year}`
  if (vehicleType) url += `/vehicletype/${encodeURIComponent(vehicleType)}`
  url += `?format=json`

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } })
    const data = await res.json()
    const models =
      data.Results?.map(
        (m: { Make_ID: number; Make_Name: string; Model_ID: number; Model_Name: string }) => ({
          makeId: m.Make_ID,
          makeName: m.Make_Name,
          modelId: m.Model_ID,
          modelName: m.Model_Name,
        })
      ) ?? []
    return NextResponse.json(models)
  } catch {
    return NextResponse.json([], { status: 500 })
  }
}
