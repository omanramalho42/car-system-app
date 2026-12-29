"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n"
import { acceptInvite } from "@/lib/shops/business-actions"
import { useAction } from "./use-action"

export function AcceptInvite({ token }: { token: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const { pending, run } = useAction()
  return (
    <Button
      size="lg"
      disabled={pending}
      onClick={() => run(() => acceptInvite(token), t("Convite aceito."), ({ path }) => router.replace(path))}
    >
      {pending && <Spinner />}
      {t("Aceitar convite")}
    </Button>
  )
}
