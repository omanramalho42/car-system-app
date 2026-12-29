"use client"

import { useId } from "react"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { useI18n } from "@/lib/i18n"

/**
 * Rótulo, dica e erro ligados ao campo, para leitores de tela anunciarem os três.
 * O erro é a frase em português vinda da validação, traduzida aqui.
 */
export function FormField({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string
  hint?: string
  error?: string
  className?: string
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => React.ReactNode
}) {
  const { t } = useI18n()
  const id = useId()
  return (
    <Field className={className} data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error || hint ? `${id}-note` : undefined })}
      {error ? (
        <FieldError id={`${id}-note`}>{t(error)}</FieldError>
      ) : (
        hint && <FieldDescription id={`${id}-note`}>{hint}</FieldDescription>
      )}
    </Field>
  )
}
