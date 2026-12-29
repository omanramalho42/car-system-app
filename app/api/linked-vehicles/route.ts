import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { listLinkedVehicles } from "@/lib/shops/business-queries"

/** Veículos da pessoa que estão em oficinas. Quem não tem conta recebe uma lista vazia. */
export async function GET() {
  const user = isDatabaseConfigured() ? await getCurrentUser() : null
  return NextResponse.json(user ? await listLinkedVehicles(user.id) : [], {
    headers: { "Cache-Control": "private, no-store" },
  })
}
