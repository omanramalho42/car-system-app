/** Leva ao primeiro campo com erro, que pode estar fora da tela. Devolve falso se nenhum campo ficou marcado. */
export async function focusFirstError() {
  // Espera o React marcar os campos.
  await new Promise((resolve) => setTimeout(resolve, 50))
  const field = document.querySelector<HTMLElement>('form [aria-invalid="true"], [data-quote-editor] [aria-invalid="true"]')
  field?.focus()
  return Boolean(field)
}
