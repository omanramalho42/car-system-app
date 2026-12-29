"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n"
import type { ActionResult } from "@/lib/shops/actions"
import type { FieldErrors } from "@/lib/shops/validation"

/** Janela com formulário: envia, mostra os erros nos campos e fecha quando salva. */
export function FormDialog({
  title,
  description,
  success,
  onSubmit,
  onClose,
  children,
}: {
  title: string
  description?: string
  success: string
  onSubmit: () => Promise<ActionResult<object>>
  onClose: () => void
  children: (errors: FieldErrors) => React.ReactNode
}) {
  const { t } = useI18n()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await onSubmit()
      if (result.ok) {
        toast.success(success)
        onClose()
        return
      }
      setErrors(result.fields ?? {})
      toast.error(t(result.error))
    } catch {
      toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
    }
    setSaving(false)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"
        {...(!description && { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle className="break-words pe-6 text-start">{title}</DialogTitle>
          {description && <DialogDescription className="text-start">{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          {children(errors)}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("Cancelar")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Spinner />}
              {t("Salvar")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
