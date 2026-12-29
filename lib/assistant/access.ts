import { createHash, timingSafeEqual } from "node:crypto"

const digest = (value: string) => createHash("sha256").update(value).digest()

/**
 * A IA cobra por uso e qualquer visitante pode criar conta, então o login não basta para limitar o gasto.
 * Sem a chave e o código de acesso configurados, ela fica desligada.
 */
export function assistantConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ASSISTANT_ACCESS_CODE)
}

export function hasAssistantAccess(request: Request) {
  const expected = process.env.ASSISTANT_ACCESS_CODE
  let given: string
  try {
    given = decodeURIComponent(request.headers.get("x-assistant-code") ?? "")
  } catch {
    return false
  }
  return Boolean(expected && given && timingSafeEqual(digest(expected), digest(given)))
}
