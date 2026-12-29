const WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]

/** Deixa só letras e números, em maiúsculas. */
export function normalizeCnpj(value: string) {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14)
}

export function formatCnpj(value: string) {
  const c = normalizeCnpj(value)
  let formatted = c.slice(0, 2)
  if (c.length > 2) formatted += `.${c.slice(2, 5)}`
  if (c.length > 5) formatted += `.${c.slice(5, 8)}`
  if (c.length > 8) formatted += `/${c.slice(8, 12)}`
  if (c.length > 12) formatted += `-${c.slice(12)}`
  return formatted
}

function checkDigit(base: string) {
  const weights = WEIGHTS.slice(WEIGHTS.length - base.length)
  // No CNPJ alfanumérico cada caractere vale seu código ASCII menos 48, o que mantém 0 a 9 iguais.
  const sum = [...base].reduce((acc, char, i) => acc + (char.charCodeAt(0) - 48) * weights[i], 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

/** Confere o formato (numérico ou alfanumérico) e os dígitos verificadores. */
export function isValidCnpj(value: string) {
  const cnpj = normalizeCnpj(value)
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false
  const first = checkDigit(cnpj.slice(0, 12))
  const second = checkDigit(cnpj.slice(0, 12) + first)
  return cnpj.endsWith(`${first}${second}`)
}
