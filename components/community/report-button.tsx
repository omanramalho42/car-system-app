"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Flag } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { authClient } from "@/lib/auth-client"
import { reportContent } from "@/lib/community/actions"
import { reportReasons } from "@/lib/community/topics"
import type { ReportInput } from "@/lib/community/validation"
import { useI18n } from "@/lib/i18n"

export function ReportButton({ target, targetId }: Pick<ReportInput, "target" | "targetId">) {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const { data } = authClient.useSession()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [sending, setSending] = useState(false)

  async function send() {
    setSending(true)
    try {
      const result = await reportContent({ target, targetId, reason })
      if (result.ok) {
        toast.success(t("Denúncia enviada para análise."))
        setOpen(false)
      } else toast.error(t(result.error))
    } catch {
      toast.error(t("Não foi possível enviar. Confira sua conexão e tente de novo."))
    }
    setSending(false)
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="-me-2 -mt-2 text-muted-foreground"
        aria-label={t("Denunciar")}
        title={t("Denunciar")}
        onClick={() => (data ? setOpen(true) : router.push(`/entrar?next=${encodeURIComponent(pathname)}`))}
      >
        <Flag />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Denunciar conteúdo")}</DialogTitle>
            <DialogDescription>{t("Quem escreveu não fica sabendo quem denunciou.")}</DialogDescription>
          </DialogHeader>
          <RadioGroup value={reason} onValueChange={setReason} aria-label={t("Motivo")}>
            {reportReasons.map(({ id, label }) => (
              <Label key={id} className="flex cursor-pointer items-center gap-3 py-1.5 font-normal">
                <RadioGroupItem value={id} />
                {t(label)}
              </Label>
            ))}
          </RadioGroup>
          <DialogFooter>
            <Button disabled={!reason || sending} onClick={send}>
              {sending && <Spinner />}
              {t("Enviar denúncia")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
