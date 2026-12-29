/** Nome público: "Ana Souza Lima" aparece como "Ana L.". */
export function publicName(name: string) {
  const [first = "", ...rest] = name.trim().split(/\s+/)
  const last = rest.at(-1)
  return last ? `${first} ${[...last][0].toUpperCase()}.` : first
}

/** Fuso fixo, para o servidor e o navegador escreverem o mesmo dia. */
export const formatDay = (date: Date, locale: string) =>
  date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" })

export const vehicleName = (post: { makeName: string | null; modelName: string | null; year: number | null }) =>
  [post.makeName, post.modelName, post.year].filter(Boolean).join(" ")

/** Uma condição por palavra: "toro 2020" acha "Fiat Toro 2020". */
export const searchTerms = (query: string) =>
  query.trim().split(/\s+/).filter(Boolean).slice(0, 6).map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`)

export const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
