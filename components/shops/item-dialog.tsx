"use client"

import { useRef, useState } from "react"
import { ImagePlus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { msg, useI18n } from "@/lib/i18n"
import { saveCatalogItem } from "@/lib/shops/actions"
import { parsePrice, type PriceType } from "@/lib/shops/format"
import type { MediaDriver } from "@/lib/shops/media"
import { mediaRule, mediaRules } from "@/lib/shops/media-rules"
import type { CatalogItem } from "@/lib/shops/queries"
import { serviceTypes, specialtyLabel } from "@/lib/shops/specialties"
import { UploadError, uploadShopMedia, type UploadedMedia } from "@/lib/shops/upload-media"
import { MAX_IMAGES, MAX_VIDEOS, type FieldErrors } from "@/lib/shops/validation"
import { FormField } from "./form-field"

const OTHER = "outro"
const toNumber = (value: string) => (value.trim() === "" ? null : Math.round(Number(value)))

export function ItemDialog({
  shopId,
  shopSpecialties,
  item,
  driver,
  onClose,
}: {
  shopId: string
  shopSpecialties: string[]
  item: CatalogItem | null
  driver: MediaDriver
  onClose: () => void
}) {
  const { t } = useI18n()
  // Um item pode ter ficado numa especialidade que a loja deixou de marcar.
  const options = [...new Set([...(item ? [item.specialty] : []), ...shopSpecialties])]
  const [kind, setKind] = useState(item?.kind ?? "service")
  const [specialty, setSpecialty] = useState(item?.specialty ?? (options.length === 1 ? options[0] : ""))
  const [serviceType, setServiceType] = useState(item ? (item.serviceType ?? OTHER) : "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [priceType, setPriceType] = useState<PriceType>(item?.priceType ?? "fixed")
  const [price, setPrice] = useState(
    item?.priceCents != null
      ? (item.priceCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })
      : ""
  )
  const [priceVaries, setPriceVaries] = useState(item?.priceVaries ?? false)
  const [duration, setDuration] = useState(String(item?.durationMinutes ?? ""))
  const [warranty, setWarranty] = useState(String(item?.warrantyDays ?? ""))
  const [media, setMedia] = useState<UploadedMedia[]>(item?.media.map(({ kind, url }) => ({ kind, url })) ?? [])
  const [uploading, setUploading] = useState(0)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const fileInput = useRef<HTMLInputElement>(null)

  function chooseServiceType(id: string) {
    const types = serviceTypes[specialty] ?? []
    // Só preenche o nome se o lojista ainda não escreveu um próprio.
    if (!name || types.some((type) => t(type.label) === name)) {
      setName(t(types.find((type) => type.id === id)?.label ?? ""))
    }
    setServiceType(id)
  }

  async function addFiles(files: File[]) {
    const room = {
      image: MAX_IMAGES - media.filter((m) => m.kind === "image").length,
      video: MAX_VIDEOS - media.filter((m) => m.kind === "video").length,
    }
    const accepted = files.filter((file) => {
      const kind = mediaRule(file.type)?.kind
      // Formatos desconhecidos seguem adiante para o envio explicar o motivo da recusa.
      return !kind || room[kind]-- > 0
    })
    if (accepted.length < files.length) toast.error(t("Cada item aceita até {max} fotos e um vídeo.", { max: MAX_IMAGES }))
    setUploading((n) => n + accepted.length)
    setErrors(({ media: _cleared, ...rest }) => rest)
    for (const file of accepted) {
      try {
        const uploaded = await uploadShopMedia(shopId, file, driver)
        setMedia((current) => [...current, uploaded])
      } catch (error) {
        toast.error(error instanceof UploadError ? t(error.message, error.params) : t("Falha ao enviar {name}.", { name: file.name }))
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const priceCents = priceType === "quote" ? null : parsePrice(price)
    const local: FieldErrors = {}
    if (!specialty) local.specialty = msg("Escolha a especialidade.")
    if (kind === "service" && !serviceType) local.serviceType = msg("Escolha o tipo de serviço.")
    if (priceType !== "quote" && !priceCents) local.priceCents = msg("Informe um valor, como 150,00.")
    if (Object.keys(local).length > 0) {
      setErrors(local)
      return
    }
    setSaving(true)
    try {
      const result = await saveCatalogItem(shopId, item?.id ?? null, {
        kind,
        specialty,
        serviceType: serviceType === OTHER || kind === "product" ? null : serviceType,
        name,
        description,
        priceType,
        priceCents,
        priceVaries,
        durationMinutes: toNumber(duration),
        warrantyDays: toNumber(warranty),
        media,
      })
      if (result.ok) {
        toast.success(t("Item salvo."))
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
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item ? t("Editar item") : t("Novo item")}</DialogTitle>
          <DialogDescription>{t("Quanto mais claro o que está incluído, menos dúvidas chegam pelo WhatsApp.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label={t("Tipo de item")}
            value={kind}
            onValueChange={(value) => value && setKind(value as typeof kind)}
          >
            <ToggleGroupItem value="service" className="px-5">
              {t("Serviço")}
            </ToggleGroupItem>
            <ToggleGroupItem value="product" className="px-5">
              {t("Produto")}
            </ToggleGroupItem>
          </ToggleGroup>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t("Especialidade")} error={errors.specialty}>
              {(field) => (
                <Select
                  value={specialty}
                  onValueChange={(value) => {
                    setSpecialty(value)
                    setServiceType("")
                  }}
                >
                  <SelectTrigger {...field} className="w-full">
                    <SelectValue placeholder={t("Escolha")} />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((id) => (
                      <SelectItem key={id} value={id}>
                        {t(specialtyLabel(id))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            {kind === "service" && (
              <FormField label={t("Tipo de serviço")} error={errors.serviceType}>
                {(field) => (
                  <Select value={serviceType} onValueChange={chooseServiceType} disabled={!specialty}>
                    <SelectTrigger {...field} className="w-full">
                      <SelectValue placeholder={t("Escolha")} />
                    </SelectTrigger>
                    <SelectContent>
                      {(serviceTypes[specialty] ?? []).map((type) => (
                        <SelectItem key={type.id} value={type.id}>
                          {t(type.label)}
                        </SelectItem>
                      ))}
                      <SelectItem value={OTHER}>{t("Outro serviço")}</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </FormField>
            )}
          </div>

          <FormField label={t("Nome")} error={errors.name}>
            {(field) => <Input {...field} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}
          </FormField>
          <FormField label={t("O que está incluído")} error={errors.description}>
            {(field) => (
              <Textarea
                {...field}
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </FormField>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t("Forma de cobrança")}>
              {(field) => (
                <Select value={priceType} onValueChange={(value) => setPriceType(value as PriceType)}>
                  <SelectTrigger id={field.id} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">{t("Valor tabelado")}</SelectItem>
                    <SelectItem value="from">{t("A partir de")}</SelectItem>
                    <SelectItem value="quote">{t("Sob orçamento")}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </FormField>
            {priceType !== "quote" && (
              <FormField label={t("Valor em reais")} error={errors.priceCents}>
                {(field) => (
                  <Input
                    {...field}
                    inputMode="decimal"
                    placeholder="150,00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                )}
              </FormField>
            )}
          </div>
          {priceType !== "quote" && (
            <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
              <Checkbox
                className="mt-0.5"
                checked={priceVaries}
                onCheckedChange={(checked) => setPriceVaries(checked === true)}
              />
              {t("Avisar que o valor pode mudar conforme o veículo e a gravidade do problema")}
            </label>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {kind === "service" && (
              <FormField label={t("Duração em minutos (opcional)")} error={errors.durationMinutes}>
                {(field) => (
                  <Input {...field} type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
                )}
              </FormField>
            )}
            <FormField label={t("Garantia em dias (opcional)")} error={errors.warrantyDays}>
              {(field) => (
                <Input {...field} type="number" min={1} value={warranty} onChange={(e) => setWarranty(e.target.value)} />
              )}
            </FormField>
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-foreground">{t("Fotos e vídeo")}</p>
            {driver === "none" ? (
              <p className="text-sm text-muted-foreground">{t("O envio de arquivos ainda não está configurado.")}</p>
            ) : (
              <>
                <ul className="flex flex-wrap gap-3">
                  {media.map((m, index) => (
                    <li key={m.url} className="relative size-24 overflow-hidden rounded-lg bg-secondary">
                      {m.kind === "image" ? (
                        <img src={m.url} alt={t("Foto {number}", { number: index + 1 })} className="h-full w-full object-cover" />
                      ) : (
                        <video src={m.url} muted preload="metadata" className="h-full w-full object-cover" />
                      )}
                      <button
                        type="button"
                        aria-label={m.kind === "image" ? t("Remover foto {number}", { number: index + 1 }) : t("Remover vídeo")}
                        onClick={() => setMedia((current) => current.filter((x) => x.url !== m.url))}
                        className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-background/80 text-foreground hover:bg-background"
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                  {uploading > 0 && (
                    <li className="flex size-24 items-center justify-center rounded-lg bg-secondary">
                      <Spinner aria-label={t("Enviando arquivos")} />
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      className="flex size-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                    >
                      <ImagePlus className="size-5" />
                      {t("Adicionar")}
                    </button>
                  </li>
                </ul>
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  hidden
                  accept={Object.keys(mediaRules).join(",")}
                  onChange={(event) => {
                    const files = [...(event.target.files ?? [])]
                    event.target.value = ""
                    addFiles(files)
                  }}
                />
                <p className="text-sm text-muted-foreground">
                  {t("Até {max} fotos de 10 MB e um vídeo de 100 MB. A primeira foto é a capa.", { max: MAX_IMAGES })}
                </p>
              </>
            )}
            {errors.media && <FieldError>{t(errors.media)}</FieldError>}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("Cancelar")}
            </Button>
            <Button type="submit" disabled={saving || uploading > 0}>
              {saving && <Spinner />}
              {t("Salvar item")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
