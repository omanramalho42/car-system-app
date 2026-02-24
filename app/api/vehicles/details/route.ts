import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const makeId = searchParams.get("makeId")
  const modelId = searchParams.get("modelId")
  const make = searchParams.get("make")
  const model = searchParams.get("model")
  const year = searchParams.get("year") || "2024"

  if (!make) {
    return NextResponse.json({ error: "Make is required" }, { status: 400 })
  }

  try {
    const url = `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/${encodeURIComponent(make)}/modelyear/${year}?format=json`
    const res = await fetch(url, { next: { revalidate: 3600 } })
    const data = await res.json()

    const vehicleData = data.Results?.find(
      (m: { Make_ID: number; Model_ID: number; Make_Name: string; Model_Name: string }) =>
        (modelId ? m.Model_ID === Number(modelId) : m.Model_Name === model) &&
        (makeId ? m.Make_ID === Number(makeId) : true)
    )

    if (!vehicleData) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 })
    }

    return NextResponse.json({
      makeId: vehicleData.Make_ID,
      makeName: vehicleData.Make_Name,
      modelId: vehicleData.Model_ID,
      modelName: vehicleData.Model_Name,
      year: Number(year),
    })
  } catch {
    return NextResponse.json({ error: "Failed to fetch vehicle data" }, { status: 500 })
  }
}
