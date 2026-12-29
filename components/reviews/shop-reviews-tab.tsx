"use client"

import { useState } from "react"
import { Copy, MessageCircle, Send } from "lucide-react"
import { toast } from "sonner"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { formatDay } from "@/lib/community/format"
import { useI18n } from "@/lib/i18n"
import { createVisit, replyToReview } from "@/lib/reviews/actions"
import type { PendingVisit, Review } from "@/lib/reviews/queries"
import { MAX_REVIEW } from "@/lib/reviews/validation"
import { ReviewCard } from "./review-card"

/** Aba do painel da loja: pedir avaliações e responder às recebidas. */
export function ShopReviewsTab({
  shop,
  items,
  reviews,
  visits,
}: {
  shop: { id: string; name: string }
  items: { id: string; name: string }[]
  reviews: Review[]
  visits: PendingVisit[]
}) {
  const { t, locale } = useI18n()
  const [itemId, setItemId] = useState("")
  const [saving, setSaving] = useState(false)

  const linkOf = (token: string) => `${window.location.origin}/avaliar/${token}`

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(linkOf(token))
      toast.success(t("Link copiado."))
    } catch {
      toast.error(t("Não foi possível copiar o link."))
    }
  }

  function share(visit: PendingVisit) {
    const text = t("Obrigado por escolher a {shop}! Conte como foi o serviço ({service}): {link}", {
      shop: shop.name,
      service: visit.title,
      link: linkOf(visit.token),
    })
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer")
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await createVisit(shop.id, itemId)
      if (result.ok) {
        setItemId("")
        toast.success(t("Link criado. Envie ao cliente."))
      } else toast.error(t(result.error))
    } catch {
      toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
    }
    setSaving(false)
  }

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="text-lg font-bold text-foreground">{t("Pedir avaliação")}</h2>
        <p className="mb-4 mt-1 max-w-prose text-sm text-muted-foreground">
          {t("Terminou um serviço? Crie um link e envie ao cliente. Cada link vale para uma avaliação.")}
        </p>
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <FormField label={t("O que o cliente fez ou comprou")} className="w-full sm:w-80">
            {(field) => (
              <Select value={itemId} onValueChange={setItemId} disabled={items.length === 0}>
                <SelectTrigger id={field.id} className="w-full">
                  <SelectValue placeholder={items.length === 0 ? t("Cadastre um item no catálogo") : t("Escolha")} />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <Button type="submit" disabled={!itemId || saving}>
            {saving ? <Spinner /> : <Send />}
            {t("Criar link")}
          </Button>
        </form>

        {visits.length > 0 && (
          <>
            <h3 className="mb-3 mt-6 text-sm font-medium text-foreground">{t("Esperando avaliação")}</h3>
            <ul className="flex flex-col gap-2">
              {visits.map((visit) => (
                <li
                  key={visit.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="break-words font-medium text-foreground">{visit.title}</p>
                    <p className="text-sm text-muted-foreground">{formatDay(visit.completedAt, locale)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => copy(visit.token)}>
                      <Copy />
                      {t("Copiar link")}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => share(visit)}>
                      <MessageCircle />
                      WhatsApp
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-foreground">{t("Avaliações recebidas")}</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("Nenhuma avaliação ainda.")}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewCard review={review}>
                  <ReplyForm shopId={shop.id} review={review} />
                </ReviewCard>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ReplyForm({ shopId, review }: { shopId: string; review: Review }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(review.reply ?? "")
  const [saving, setSaving] = useState(false)

  if (!open) {
    return (
      <Button variant="secondary" size="sm" className="mt-4" onClick={() => setOpen(true)}>
        {review.reply ? t("Editar resposta") : t("Responder")}
      </Button>
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await replyToReview(shopId, review.id, text)
      if (result.ok) {
        toast.success(text.trim() ? t("Resposta publicada.") : t("Resposta apagada."))
        setOpen(false)
      } else toast.error(t(result.error))
    } catch {
      toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
    }
    setSaving(false)
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
      <Textarea
        autoFocus
        aria-label={t("Sua resposta")}
        rows={3}
        maxLength={MAX_REVIEW}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving || (!text.trim() && !review.reply)}>
          {saving && <Spinner />}
          {t("Publicar resposta")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t("Cancelar")}
        </Button>
      </div>
    </form>
  )
}
