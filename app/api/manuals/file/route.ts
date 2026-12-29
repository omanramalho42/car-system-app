import { NextRequest, NextResponse } from "next/server"
import { findManualSources, isAllowedManualUrl } from "@/lib/manual/catalog"

export const maxDuration = 60

const MAX_REDIRECTS = 4

/** Segue redirecionamentos conferindo cada destino, para nunca sair dos dominios das montadoras. */
async function fetchFromManufacturer(startUrl: string, signal: AbortSignal) {
  let url = startUrl
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    if (!isAllowedManualUrl(url)) return null
    const res = await fetch(url, {
      redirect: "manual",
      signal,
      cache: "no-store",
      headers: { Accept: "application/pdf", "User-Agent": "Mozilla/5.0 (compatible; AutoGest)" },
    })
    if (res.status < 300 || res.status >= 400) return res
    const location = res.headers.get("location")
    await res.body?.cancel()
    if (!location) return null
    url = new URL(location, url).toString()
  }
  return null
}

/**
 * Repassa o PDF oficial ao navegador, que nao pode busca-lo direto por causa de CORS.
 * Recebe o veiculo e o id da fonte, nunca uma URL.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const makeName = params.get("make")
  const modelName = params.get("model")
  const year = Number(params.get("year"))

  if (!makeName || !modelName || !Number.isInteger(year)) {
    return NextResponse.json({ error: "make, model and year are required" }, { status: 400 })
  }

  const source = findManualSources({ makeName, modelName, year }).find((s) => s.id === params.get("source"))
  if (!source) {
    return NextResponse.json({ error: "Manual not found" }, { status: 404 })
  }

  try {
    const upstream = await fetchFromManufacturer(source.url, request.signal)
    if (!upstream?.ok || !upstream.body) {
      await upstream?.body?.cancel()
      // A montadora nao publicou este modelo/ano; tentar de novo nao adianta.
      if (upstream?.status === 404) return NextResponse.json({ error: "Manual not found" }, { status: 404 })
      return NextResponse.json({ error: "Manual unavailable" }, { status: 502 })
    }
    const type = upstream.headers.get("content-type") ?? ""
    if (type.includes("text/html")) {
      await upstream.body.cancel()
      return NextResponse.json({ error: "Manual unavailable" }, { status: 502 })
    }

    const headers = new Headers({
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=86400",
    })
    // Com compressao, o tamanho informado nao corresponde ao que o navegador recebe.
    const length = upstream.headers.get("content-length")
    if (length && !upstream.headers.get("content-encoding")) headers.set("X-Manual-Size", length)
    return new NextResponse(upstream.body, { headers })
  } catch {
    return NextResponse.json({ error: "Manual unavailable" }, { status: 502 })
  }
}
