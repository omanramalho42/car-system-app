import type { ManualRequest } from "./catalog"

const MAX_NAME = 60

/** Le o veiculo dos parametros da rota; null quando falta algo ou o valor e absurdo. */
export function parseManualRequest(params: URLSearchParams): ManualRequest | null {
  const makeName = params.get("make")?.trim()
  const modelName = params.get("model")?.trim()
  const year = Number(params.get("year"))
  if (!makeName || !modelName || makeName.length > MAX_NAME || modelName.length > MAX_NAME) return null
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return null
  return { makeName, modelName, year }
}
