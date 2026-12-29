import { localeDirection, type Locale } from "./locales"

/** Texto simples, ou uma forma por categoria de plural do idioma (`one`, `few`, `other`...), escolhida por `count`. */
export type Message = string | (Partial<Record<Intl.LDMLPluralRule, string>> & { other: string })
export type Messages = Record<string, Message>
export type Params = Record<string, string | number>

export function createTranslator(locale: Locale, messages: Messages) {
  const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options).format(value)

  return {
    locale,
    dir: localeDirection(locale),

    /** Traduz um texto escrito em português. Sem tradução, mostra o próprio português. */
    t(source: string, params: Params = {}) {
      const message = Object.hasOwn(messages, source) ? messages[source] : source
      const text =
        typeof message === "string"
          ? message
          : (message[new Intl.PluralRules(locale).select(Number(params.count))] ?? message.other)
      return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
        const value = params[name]
        if (value === undefined) return placeholder
        return name === "count" && typeof value === "number" ? formatNumber(value) : String(value)
      })
    },

    formatNumber,

    /** Os valores são registrados em reais. O idioma muda só a escrita, sem converter a moeda. */
    formatCurrency(value: number, options?: Intl.NumberFormatOptions) {
      return formatNumber(value, { style: "currency", currency: "BRL", currencyDisplay: "narrowSymbol", ...options })
    },
  }
}

export type Translator = ReturnType<typeof createTranslator>

/** Marca, fora de componentes, um texto que será exibido depois com `t(label)`. */
export function msg(source: string) {
  return source
}
