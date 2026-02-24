import { NextResponse } from "next/server"

export async function GET() {
  try {
    const res = await fetch(
      "https://vpic.nhtsa.dot.gov/api/vehicles/GetAllMakes?format=json",
      { next: { revalidate: 86400 } }
    )
    const data = await res.json()
    const makes = data.Results?.map((m: { Make_ID: number; Make_Name: string }) => ({
      id: m.Make_ID,
      name: m.Make_Name,
    })) ?? []
    return NextResponse.json(makes)
  } catch {
    return NextResponse.json([], { status: 500 })
  }
}
