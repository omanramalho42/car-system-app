"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { useI18n } from "@/lib/i18n"
import type { ActionResult } from "@/lib/shops/actions"

/** Roda uma ação do servidor e avisa o resultado. */
export function useAction() {
  const { t } = useI18n()
  const [pending, startTransition] = useTransition()

  function run<T extends object>(action: () => Promise<ActionResult<T>>, success?: string, onSuccess?: (data: T) => void) {
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.ok) {
          toast.error(t(result.error))
          return
        }
        if (success) toast.success(success)
        onSuccess?.(result)
      } catch {
        toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
      }
    })
  }

  return { pending, run }
}
