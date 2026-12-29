import Anthropic from "@anthropic-ai/sdk"
import { NextResponse } from "next/server"
import { assistantConfigured, hasAssistantAccess } from "@/lib/assistant/access"
import { SYSTEM_PROMPT } from "@/lib/assistant/prompt"
import { toolDefinitions } from "@/lib/assistant/tools"

export const maxDuration = 120

const MODEL = "claude-opus-5-6"
const MAX_MESSAGES = 200

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Diz se a IA está ligada e se o código enviado vale. */
export async function GET(request: Request) {
  return NextResponse.json(
    { configured: assistantConfigured(), allowed: assistantConfigured() && hasAssistantAccess(request) },
    { headers: { "Cache-Control": "no-store" } }
  )
}

export async function POST(request: Request) {
  if (!assistantConfigured()) return fail("not_configured", 503)
  if (!hasAssistantAccess(request)) return fail("access_denied", 401)

  let messages: Anthropic.Beta.BetaMessageParam[]
  try {
    messages = (await request.json()).messages
  } catch {
    return fail("invalid_request", 400)
  }
  // Só turnos comuns: "system" vindo do navegador teria autoridade sobre as regras acima.
  const valid =
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= MAX_MESSAGES &&
    messages.every((m) => m?.role === "user" || m?.role === "assistant")
  if (!valid) return fail("invalid_request", 400)

  try {
    const stream = new Anthropic().beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "medium" },
        cache_control: { type: "ephemeral" },
        system: SYSTEM_PROMPT,
        tools: toolDefinitions,
        messages,
        // Se um filtro de segurança recusar por engano, outro modelo responde na mesma chamada.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { signal: request.signal }
    )
    // Espera a conexão, para que chave inválida ou limite virem um status, e não um stream quebrado.
    await stream.withResponse()
    return new Response(stream.toReadableStream(), {
      headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return fail("busy", 429)
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      console.error("Assistente: chave da API recusada", error.status)
      return fail("not_configured", 503)
    }
    if (error instanceof Anthropic.BadRequestError) {
      console.error("Assistente: pedido recusado", error.message)
      return fail("invalid_request", 400)
    }
    console.error("Assistente: falha ao chamar a IA", error instanceof Error ? error.message : error)
    return fail("unavailable", 502)
  }
}
