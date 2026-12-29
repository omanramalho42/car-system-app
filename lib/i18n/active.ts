import { SOURCE_LOCALE } from "./locales"
import { createTranslator, type Translator } from "./translator"

/**
 * Tradutor da página aberta, para funções auxiliares que não podem usar hooks (como `formatDate`).
 * Só muda no navegador: no servidor, a variável seria compartilhada entre visitantes.
 */
let active = createTranslator(SOURCE_LOCALE, {})

export function setActiveTranslator(translator: Translator) {
  if (typeof window !== "undefined") active = translator
}

export function activeTranslator() {
  return active
}
