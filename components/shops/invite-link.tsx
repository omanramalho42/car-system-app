"use client"

import { Copy, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/lib/i18n"

/** Mostra o link uma única vez: depois só dá para gerar outro. */
export function InviteLink({
  title,
  path,
  message,
  phone,
  onClose,
}: {
  title: string
  path: string
  message: string
  phone?: string | null
  onClose: () => void
}) {
  const { t } = useI18n()
  const url = window.location.origin + path

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t("Link copiado."))
    } catch {
      toast.error(t("Não foi possível copiar. Selecione o link e copie."))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pe-6 text-start">{title}</DialogTitle>
          <DialogDescription className="text-start">
            {t("O link vale por 7 dias e só uma pessoa pode usar. Envie só para quem deve receber.")}
          </DialogDescription>
        </DialogHeader>
        <Input readOnly value={url} aria-label={t("Link do convite")} onFocus={(event) => event.target.select()} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={copy}>
            <Copy />
            {t("Copiar link")}
          </Button>
          <Button asChild>
            <a
              href={`https://wa.me/${phone ? `55${phone}` : ""}?text=${encodeURIComponent(`${message} ${url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle />
              {t("Enviar no WhatsApp")}
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
