"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ImagePlus, Monitor, Smartphone, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { msg, useI18n } from "@/lib/i18n"
import { updateShopTheme } from "@/lib/shops/actions"
import type { MediaDriver } from "@/lib/shops/media"
import { mediaRule, mediaRules } from "@/lib/shops/media-rules"
import type { ShopWithCatalog } from "@/lib/shops/queries"
import { accents, backgrounds, backgroundStyle, layouts, themeColors, type ShopTheme } from "@/lib/shops/theme"
import { UploadError, uploadShopMedia } from "@/lib/shops/upload-media"
import { cn } from "@/lib/utils"
import { ShopView } from "./shop-view"
import { useAction } from "./use-action"

const imageTypes = Object.entries(mediaRules)
  .filter(([, rule]) => rule.kind === "image")
  .map(([type]) => type)
  .join(",")

const entries = <T extends object>(object: T) => Object.entries(object) as [keyof T, T[keyof T]][]

export function ThemeEditor({ shop, driver }: { shop: ShopWithCatalog; driver: MediaDriver }) {
  const { t } = useI18n()
  const { pending, run } = useAction()
  const [theme, setTheme] = useState(shop.theme)
  const [saved, setSaved] = useState(shop.theme)
  const [device, setDevice] = useState<"phone" | "desktop">("desktop")
  const [uploading, setUploading] = useState(0)
  const dirty = JSON.stringify(theme) !== JSON.stringify(saved)

  const set = <K extends keyof ShopTheme>(key: K, value: ShopTheme[K]) =>
    setTheme((current) => ({ ...current, [key]: value }))

  const imageField = (key: "logoUrl" | "coverUrl" | "backgroundUrl", label: string, hint: string) => (
    <ImageField
      label={t(label)}
      hint={t(hint)}
      url={theme[key]}
      shopId={shop.id}
      driver={driver}
      onChange={(url) => set(key, url)}
      onUploading={(delta) => setUploading((n) => n + delta)}
    />
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_1fr]">
      <div className="flex min-w-0 flex-col gap-8">
        <Choices legend={t("Organização da página")}>
          {entries(layouts).map(([id, { label, hint }]) => (
            <Choice key={id} name="layout" checked={theme.layout === id} onChange={() => set("layout", id)}>
              <LayoutSketch layout={id} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">{t(label)}</span>
                <span className="block text-sm text-muted-foreground">{t(hint)}</span>
              </span>
            </Choice>
          ))}
        </Choices>

        <fieldset>
          <legend className="mb-3 font-bold text-foreground">{t("Cor de destaque")}</legend>
          <div className="flex flex-wrap gap-2">
            {entries(accents).map(([id, { label, color, foreground }]) => (
              <label
                key={id}
                title={t(label)}
                className="flex size-10 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-background has-focus-visible:ring-2 has-focus-visible:ring-foreground"
                style={{ backgroundColor: color, color: foreground }}
              >
                <input
                  type="radio"
                  name="accent"
                  className="sr-only"
                  aria-label={t(label)}
                  checked={theme.accent === id}
                  onChange={() => set("accent", id)}
                />
                {theme.accent === id && <Check className="size-5" />}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset style={themeColors(theme)}>
          <legend className="mb-3 font-bold text-foreground">{t("Fundo")}</legend>
          <div className="grid grid-cols-3 gap-3">
            {entries(backgrounds).map(([id, { label }]) => (
              <label key={id} className="cursor-pointer text-center text-sm text-foreground">
                <input
                  type="radio"
                  name="background"
                  className="peer sr-only"
                  checked={theme.background === id}
                  onChange={() => set("background", id)}
                />
                <span
                  aria-hidden
                  className="mb-1.5 flex h-16 items-center justify-center rounded-lg border-2 border-border bg-background text-muted-foreground peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-foreground"
                  style={backgroundStyle({ ...theme, background: id })}
                >
                  {id === "image" && !theme.backgroundUrl && <ImagePlus className="size-5" />}
                </span>
                {t(label)}
              </label>
            ))}
          </div>
        </fieldset>

        <section className="flex flex-col gap-5">
          <h2 className="font-bold text-foreground">{t("Imagens")}</h2>
          {driver === "none" ? (
            <p className="text-sm text-muted-foreground">{t("O envio de arquivos ainda não está configurado.")}</p>
          ) : (
            <>
              {imageField("logoUrl", msg("Logo"), msg("Quadrada, com o símbolo no centro."))}
              {imageField("coverUrl", msg("Capa"), msg("Horizontal, como a fachada ou a equipe trabalhando."))}
              {theme.background === "image" &&
                imageField("backgroundUrl", msg("Imagem de fundo"), msg("Ela é escurecida para o texto continuar legível."))}
            </>
          )}
        </section>

        <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-border bg-background px-4 py-3 lg:mx-0 lg:px-0">
          <Button
            size="lg"
            disabled={pending || uploading > 0 || !dirty}
            onClick={() => run(() => updateShopTheme(shop.id, theme), t("Aparência salva."), () => setSaved(theme))}
          >
            {(pending || uploading > 0) && <Spinner />}
            {t("Salvar aparência")}
          </Button>
          {dirty && (
            <Button size="lg" variant="ghost" disabled={pending} onClick={() => setTheme(saved)}>
              {t("Desfazer")}
            </Button>
          )}
        </div>
      </div>

      <section className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-bold text-foreground">{t("Prévia")}</h2>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label={t("Tamanho da prévia")}
            value={device}
            onValueChange={(value) => value && setDevice(value as typeof device)}
          >
            <ToggleGroupItem value="desktop" aria-label={t("Computador")}>
              <Monitor />
            </ToggleGroupItem>
            <ToggleGroupItem value="phone" aria-label={t("Celular")}>
              <Smartphone />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <Preview width={device === "phone" ? 390 : 1180}>
          <ShopView shop={shop} theme={theme} />
        </Preview>
      </section>
    </div>
  )
}

/** Desenha a página na largura pedida e a encolhe para caber no espaço disponível. */
function Preview({ width, children }: { width: number; children: React.ReactNode }) {
  const { t } = useI18n()
  const frame = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(0)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width))
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])

  const zoom = Math.min(1, (available - 2) / width)
  // Dentro do zoom, a altura da tela precisa crescer para o fundo cobrir a prévia inteira.
  const page = { width, zoom, "--view-height": `calc(70dvh / ${zoom})` } as React.CSSProperties

  return (
    <div ref={frame}>
      <div
        tabIndex={0}
        role="region"
        aria-label={t("Prévia")}
        className="mx-auto grid h-[70dvh] max-w-full overflow-y-auto overflow-x-hidden rounded-xl border border-border"
        style={{ width }}
      >
        {available > 0 && (
          <div inert className="grid" style={page}>
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

function Choices({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 font-bold text-foreground">{legend}</legend>
      <div className="flex flex-col gap-2">{children}</div>
    </fieldset>
  )
}

function Choice({
  name,
  checked,
  onChange,
  children,
}: {
  name: string
  checked: boolean
  onChange: () => void
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-secondary has-focus-visible:ring-2 has-focus-visible:ring-foreground",
        checked ? "border-primary bg-primary/10" : "border-border"
      )}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      {children}
    </label>
  )
}

function LayoutSketch({ layout }: { layout: ShopTheme["layout"] }) {
  const block = "rounded-[2px] bg-muted-foreground/50"
  const accent = "rounded-[2px] bg-primary"
  return (
    <span aria-hidden className="grid h-11 w-16 shrink-0 gap-1 rounded-md border border-border bg-background p-1">
      {layout === "cover" && (
        <span className="grid grid-cols-3 grid-rows-2 gap-1">
          <span className={cn(accent, "col-span-3")} />
          <span className={cn(block, "col-span-2")} />
          <span className={block} />
        </span>
      )}
      {layout === "side" && (
        <span className="grid grid-cols-3 grid-rows-2 gap-1">
          <span className={cn(accent, "row-span-2")} />
          <span className={cn(block, "col-span-2")} />
          <span className={cn(block, "col-span-2")} />
        </span>
      )}
      {layout === "gallery" && (
        <span className="grid grid-cols-4 grid-rows-3 gap-1">
          <span className={cn(accent, "col-span-2 row-span-2")} />
          <span className={accent} />
          <span className={accent} />
          <span className={accent} />
          <span className={accent} />
          <span className={cn(block, "col-span-4")} />
        </span>
      )}
    </span>
  )
}

function ImageField({
  label,
  hint,
  url,
  shopId,
  driver,
  onChange,
  onUploading,
}: {
  label: string
  hint: string
  url: string | null
  shopId: string
  driver: MediaDriver
  onChange: (url: string | null) => void
  onUploading: (delta: 1 | -1) => void
}) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function send(file: File) {
    if (mediaRule(file.type)?.kind !== "image") {
      toast.error(t("Use uma foto JPG, PNG ou WebP."))
      return
    }
    setBusy(true)
    onUploading(1)
    try {
      onChange((await uploadShopMedia(shopId, file, driver)).url)
    } catch (error) {
      toast.error(
        error instanceof UploadError ? t(error.message, error.params) : t("Falha ao enviar {name}.", { name: file.name })
      )
    } finally {
      setBusy(false)
      onUploading(-1)
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-muted-foreground">
        {busy ? (
          <Spinner aria-label={t("Enviando arquivos")} />
        ) : url ? (
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus className="size-5" />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mb-2 text-sm text-muted-foreground">{hint}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            {url ? t("Trocar") : t("Enviar foto")}
          </Button>
          {url && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onChange(null)}>
              <X />
              {t("Tirar")}
            </Button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={imageTypes}
        aria-label={label}
        onChange={(event) => {
          const [file] = event.target.files ?? []
          event.target.value = ""
          if (file) send(file)
        }}
      />
    </div>
  )
}
