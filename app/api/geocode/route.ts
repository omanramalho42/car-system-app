import { getCurrentUser } from "@/lib/auth"

/**
 * Localiza um endereço no OpenStreetMap. A política do Nominatim proíbe autocompletar,
 * então a tela só chama quando o usuário pede.
 */
export async function GET(request: Request) {
  if (!(await getCurrentUser())) return Response.json({ error: "Entre na sua conta." }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const get = (key: string) => (searchParams.get(key) ?? "").trim().slice(0, 120)
  const [street, number, city, state] = ["street", "number", "city", "state"].map(get)
  if (!city || !state) return Response.json({ error: "Informe a cidade e o estado." }, { status: 400 })

  // Do mais exato para o mais amplo: sem o número, ainda serve de ponto de partida para o ajuste no mapa.
  const attempts = [
    ...(street ? [{ street: `${number} ${street}`.trim(), precise: Boolean(number) }] : []),
    { street: "", precise: false },
  ]
  try {
    for (const attempt of attempts) {
      const query = new URLSearchParams({ format: "json", limit: "1", countrycodes: "br", city, state })
      if (attempt.street) query.set("street", attempt.street)
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, {
        headers: { "User-Agent": "car-shop-directory/1.0", "Accept-Language": "pt-BR" },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 60 * 60 * 24 * 30 },
      })
      if (!response.ok) throw new Error(`Nominatim respondeu ${response.status}`)
      const [place] = (await response.json()) as { lat: string; lon: string }[]
      if (place) return Response.json({ lat: Number(place.lat), lng: Number(place.lon), precise: attempt.precise })
    }
    return Response.json({ error: "Endereço não encontrado. Marque o ponto no mapa." }, { status: 404 })
  } catch (error) {
    console.error("Busca de endereço falhou", error)
    return Response.json({ error: "A busca de endereço falhou. Marque o ponto no mapa." }, { status: 503 })
  }
}
