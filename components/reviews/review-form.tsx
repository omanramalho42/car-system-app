"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Star } from "lucide-react"
import { toast } from "sonner"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { msg, useI18n } from "@/lib/i18n"
import { saveReview } from "@/lib/reviews/actions"
import { MAX_REVIEW } from "@/lib/reviews/validation"
import type { FieldErrors } from "@/lib/shops/validation"
import { cn } from "@/lib/utils"

const meanings = [msg("Péssimo"), msg("Ruim"), msg("Regular"), msg("Bom"), msg("Ótimo")]

export function ReviewForm({
  token,
  initial,
  returnTo,
}: {
  token: string
  initial: { rating: number; body: string; priceAsAgreed: boolean | null } | null
  returnTo: string
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [body, setBody] = useState(initial?.body ?? "")
  const [price, setPrice] = useState(initial?.priceAsAgreed == null ? "" : initial.priceAsAgreed ? "yes" : "no")
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await saveReview(token, { rating, body, priceAsAgreed: price === "" ? null : price === "yes" })
      if (result.ok) {
        toast.success(t("Avaliação publicada. Obrigado!"))
        router.push(returnTo)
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-foreground">{t("Sua nota")}</legend>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex">
            {meanings.map((meaning, index) => (
              <label
                key={meaning}
                className="cursor-pointer rounded-md p-1.5 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  name="rating"
                  className="sr-only"
                  checked={rating === index + 1}
                  onChange={() => setRating(index + 1)}
                />
                <Star className={cn("size-8", index < rating ? "fill-accent text-accent" : "text-muted-foreground")} aria-hidden />
                <span className="sr-only">
                  {index + 1}, {t(meaning)}
                </span>
              </label>
            ))}
          </div>
          {rating > 0 && (
            <span className="text-foreground" aria-hidden>
              {t(meanings[rating - 1])}
            </span>
          )}
        </div>
        {errors.rating && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {t(errors.rating)}
          </p>
        )}
      </fieldset>

      <FormField
        label={t("Como foi o serviço")}
        hint={t("Prazo, atendimento e resultado ajudam quem está escolhendo.")}
        error={errors.body && t(errors.body)}
      >
        {(field) => (
          <Textarea {...field} rows={5} maxLength={MAX_REVIEW} value={body} onChange={(e) => setBody(e.target.value)} />
        )}
      </FormField>

      <div>
        <p id="price-question" className="mb-2 text-sm font-medium text-foreground">
          {t("O valor final foi o combinado? (opcional)")}
        </p>
        <ToggleGroup type="single" variant="outline" aria-labelledby="price-question" value={price} onValueChange={setPrice}>
          <ToggleGroupItem value="yes" className="px-5">
            {t("Sim")}
          </ToggleGroupItem>
          <ToggleGroupItem value="no" className="px-5">
            {t("Não")}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Button type="submit" size="lg" className="self-start" disabled={saving}>
        {saving && <Spinner />}
        {initial ? t("Salvar avaliação") : t("Publicar avaliação")}
      </Button>
    </form>
  )
}
