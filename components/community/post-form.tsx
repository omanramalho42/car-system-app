"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { savePost } from "@/lib/community/actions"
import { vehicleName } from "@/lib/community/format"
import type { Post } from "@/lib/community/queries"
import { topicNeedsVehicle, topicOf, topics } from "@/lib/community/topics"
import { MAX_BODY, MAX_TITLE } from "@/lib/community/validation"
import { useI18n } from "@/lib/i18n"
import type { FieldErrors } from "@/lib/shops/validation"
import { cn } from "@/lib/utils"
import { usePersonalVehicles } from "@/lib/vehicle-store"
import { ShopPicker, type PickedShop } from "./shop-picker"

/** Aceita "85.000" e "85 000". Texto que não é número vira NaN, que a validação recusa. */
const parseWhole = (value: string) => {
  const clean = value.replace(/[.,\s]/g, "")
  return clean === "" ? null : /^\d+$/.test(clean) ? Number(clean) : Number.NaN
}

export function PostForm({ post }: { post?: Post }) {
  const { t } = useI18n()
  const router = useRouter()
  const vehicles = usePersonalVehicles()
  const [topic, setTopic] = useState(post?.topic ?? "")
  const [title, setTitle] = useState(post?.title ?? "")
  const [body, setBody] = useState(post?.body ?? "")
  const [makeName, setMakeName] = useState(post?.makeName ?? "")
  const [modelName, setModelName] = useState(post?.modelName ?? "")
  const [year, setYear] = useState(String(post?.year ?? ""))
  const [mileage, setMileage] = useState(String(post?.mileageKm ?? ""))
  const [shop, setShop] = useState<PickedShop | null>(
    post?.shopId && post.shopName ? { id: post.shopId, name: post.shopName } : null
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const errorOf = (field: string) => errors[field] && t(errors[field])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await savePost(post?.id ?? null, {
        topic,
        title,
        body,
        makeName,
        modelName,
        year: parseWhole(year),
        mileageKm: parseWhole(mileage),
        shopId: shop?.id ?? null,
      })
      if (result.ok) {
        toast.success(post ? t("Relato atualizado.") : t("Relato publicado."))
        router.push(`/comunidade/${result.id}`)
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
        <legend className="mb-2 text-sm font-medium text-foreground">{t("Assunto")}</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map(({ id, label, icon: Icon }) => (
            <label
              key={id}
              className={cn(
                "flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                "has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
                topic === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <input type="radio" name="topic" className="sr-only" checked={topic === id} onChange={() => setTopic(id)} />
              <Icon className="size-4" />
              {t(label)}
            </label>
          ))}
        </div>
        {errors.topic && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errorOf("topic")}
          </p>
        )}
      </fieldset>

      {topic === "oficina" && (
        <FormField
          label={t("Loja (opcional)")}
          hint={t("O relato não muda a nota da loja. Só quem fez um serviço nela pode avaliar.")}
          error={errorOf("shopId")}
        >
          {(field) => <ShopPicker field={field} value={shop} onChange={setShop} />}
        </FormField>
      )}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-medium text-foreground">
          {topic === "" || topicNeedsVehicle(topic) ? t("Carro") : t("Carro (opcional)")}
        </legend>
        {vehicles.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("Usar um dos meus veículos")}>
            {vehicles.map((v) => (
              <Button
                key={`${v.makeId}-${v.modelId}-${v.year}`}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setMakeName(v.makeName)
                  setModelName(v.modelName)
                  setYear(String(v.year))
                }}
              >
                {vehicleName(v)}
              </Button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <FormField label={t("Marca")} error={errorOf("makeName")}>
            {(field) => <Input {...field} maxLength={60} value={makeName} onChange={(e) => setMakeName(e.target.value)} />}
          </FormField>
          <FormField label={t("Modelo")} error={errorOf("modelName")}>
            {(field) => <Input {...field} maxLength={60} value={modelName} onChange={(e) => setModelName(e.target.value)} />}
          </FormField>
          <FormField label={t("Ano")} error={errorOf("year")}>
            {(field) => (
              <Input {...field} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} />
            )}
          </FormField>
          <FormField label={t("Quilometragem")} error={errorOf("mileageKm")}>
            {(field) => (
              <Input {...field} inputMode="numeric" maxLength={10} value={mileage} onChange={(e) => setMileage(e.target.value)} />
            )}
          </FormField>
        </div>
      </fieldset>

      <FormField label={t("Título")} error={errorOf("title")}>
        {(field) => <Input {...field} maxLength={MAX_TITLE} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </FormField>

      <FormField label={t("Relato")} hint={topic ? t(topicOf(topic).hint) : undefined} error={errorOf("body")}>
        {(field) => (
          <Textarea {...field} rows={8} maxLength={MAX_BODY} value={body} onChange={(e) => setBody(e.target.value)} />
        )}
      </FormField>

      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          {t("Seu primeiro nome e a inicial do sobrenome aparecem no relato. Não publique placa, telefone ou endereço.")}
        </p>
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Spinner />}
          {post ? t("Salvar relato") : t("Publicar relato")}
        </Button>
      </div>
    </form>
  )
}
