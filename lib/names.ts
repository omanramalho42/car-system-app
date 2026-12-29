/** Compara nomes sem acento, pontuacao nem maiusculas: "HR-V" e "hrv" sao iguais. */
export function nameKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
}
