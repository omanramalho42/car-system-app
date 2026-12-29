import { NextResponse } from "next/server"
import { listMakes } from "@/lib/catalog"

export function GET() {
  return NextResponse.json(listMakes())
}
