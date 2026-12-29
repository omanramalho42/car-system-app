interface LocaleEntry {
  /** Nome no próprio idioma. */
  name: string
  dir?: "rtl"
}

/**
 * Idiomas do app. Para incluir um idioma:
 * 1. acrescente uma linha aqui, com o nome no próprio idioma (`dir: "rtl"` se for escrito da direita para a esquerda);
 * 2. crie `messages/<código>.json`;
 * 3. rode `pnpm i18n:check`, que lista o que falta traduzir.
 */
const registry = {
  "pt-BR": { name: "Português" },
  en: { name: "English" },
  es: { name: "Español" },
} satisfies Record<string, LocaleEntry>

export type Locale = keyof typeof registry
export type Direction = "ltr" | "rtl"

/** Idioma em que os textos são escritos no código. */
export const SOURCE_LOCALE: Locale = "pt-BR"
export const LOCALE_COOKIE = "autogest_lang"

export const locales = Object.keys(registry) as Locale[]

export function isLocale(value: string | undefined): value is Locale {
  return value !== undefined && Object.hasOwn(registry, value)
}

export function localeName(locale: Locale) {
  return registry[locale].name
}

export function localeDirection(locale: Locale): Direction {
  const entry: LocaleEntry = registry[locale]
  return entry.dir ?? "ltr"
}

/** Escolhe o idioma do app mais próximo do cabeçalho Accept-Language do navegador. */
export function matchLocale(acceptLanguage: string | null): Locale {
  const preferred = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry.trim().split(";")
      const q = params.find((p) => p.trim().startsWith("q="))
      return { tag: tag.toLowerCase(), q: q ? Number(q.trim().slice(2)) : 1 }
    })
    .filter(({ tag, q }) => tag && q > 0)
    .sort((a, b) => b.q - a.q)

  for (const { tag } of preferred) {
    const exact = locales.find((l) => l.toLowerCase() === tag)
    if (exact) return exact
    const language = tag.split("-")[0]
    const sameLanguage = locales.find((l) => l.toLowerCase().split("-")[0] === language)
    if (sameLanguage) return sameLanguage
  }
  return SOURCE_LOCALE
}
