"use client"

import { useState } from "react"
import Link from "next/link"
import { ClipboardList, Clock, MessageCircle, Play, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { msg, useI18n } from "@/lib/i18n"
import { formatDuration, formatPrice } from "@/lib/shops/format"
import type { CatalogItem } from "@/lib/shops/queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import { cn } from "@/lib/utils"

const sections = [
  { kind: "service", title: msg("Serviços") },
  { kind: "product", title: msg("Produtos") },
] as const

export function ShopCatalog({
  items,
  shopName,
  shopSlug,
  whatsapp,
  colors,
}: {
  items: CatalogItem[]
  shopName: string
  shopSlug: string
  whatsapp: string | null
  /** A janela do item abre fora da página da loja, então recebe as cores do tema à parte. */
  colors: React.CSSProperties
}) {
  const i18n = useI18n()
  const { t } = i18n
  const [open, setOpen] = useState<CatalogItem | null>(null)

  return (
    <div className="flex flex-col gap-8">
      {sections.map(({ kind, title }) => {
        const list = items.filter((item) => item.kind === kind)
        if (list.length === 0) return null
        return (
          <section key={kind}>
            <h2 className="mb-4 text-xl font-bold text-foreground">{t(title)}</h2>
            <ul className="grid gap-4 @xl:grid-cols-2">
              {list.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(item)}
                    className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-primary"
                  >
                    <Cover item={item} />
                    <span className="flex flex-1 flex-col gap-1 p-4">
                      <span className="break-words font-bold text-foreground">{item.name}</span>
                      <span className="line-clamp-2 break-words text-sm text-muted-foreground">{item.description}</span>
                      <span className="mt-auto pt-2 font-medium tabular-nums text-foreground">{formatPrice(item, i18n)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {items.length === 0 && <p className="text-muted-foreground">{t("Esta loja está atualizando o catálogo.")}</p>}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        {open && (
          <DialogContent style={colors} className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="pr-6 text-left">{open.name}</DialogTitle>
              <DialogDescription className="text-left">{t(specialtyLabel(open.specialty))}</DialogDescription>
            </DialogHeader>
            <Gallery key={open.id} item={open} />
            <p className="whitespace-pre-line break-words text-foreground">{open.description}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {open.durationMinutes && (
                <span className="flex items-center gap-2">
                  <Clock className="size-4" />
                  {t("Leva cerca de {duration}", { duration: formatDuration(open.durationMinutes) })}
                </span>
              )}
              {open.warrantyDays && (
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4" />
                  {t("Garantia de {count} dias", { count: open.warrantyDays })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
              <div className="max-w-xs">
                <p className="text-lg font-bold tabular-nums text-foreground">{formatPrice(open, i18n)}</p>
                {open.priceVaries && (
                  <p className="text-sm text-muted-foreground">
                    {t("O valor pode mudar conforme o veículo e a gravidade do problema.")}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {whatsapp && (
                  <Button asChild variant="secondary">
                    <a
                      href={`https://wa.me/55${whatsapp}?text=${encodeURIComponent(
                        t("Olá, {shop}! Vi \"{item}\" no AutoGest e quero saber mais.", { shop: shopName, item: open.name })
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle />
                      {t("Perguntar no WhatsApp")}
                    </a>
                  </Button>
                )}
                <Button asChild>
                  <Link href={`/lojas/${shopSlug}/orcamento?item=${open.id}`}>
                    <ClipboardList />
                    {t("Pedir orçamento")}
                  </Link>
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

function Cover({ item }: { item: CatalogItem }) {
  const { t } = useI18n()
  const image = item.media.find((m) => m.kind === "image")
  const video = item.media.find((m) => m.kind === "video")
  if (!image && !video) return null
  return (
    <span className="relative block aspect-video w-full bg-secondary">
      {image ? (
        <img src={image.url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <video src={video!.url} muted preload="metadata" className="h-full w-full object-cover" />
      )}
      {video && (
        <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-background/80 px-2 py-1 text-xs text-foreground">
          <Play className="size-3" />
          {t("Vídeo")}
        </span>
      )}
    </span>
  )
}

function Gallery({ item }: { item: CatalogItem }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const current = item.media[index]
  if (!current) return null
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="aspect-video overflow-hidden rounded-lg bg-secondary">
        {current.kind === "image" ? (
          <img src={current.url} alt={item.name} className="h-full w-full object-contain" />
        ) : (
          <video src={current.url} controls playsInline className="h-full w-full" />
        )}
      </div>
      {item.media.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {item.media.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                aria-label={m.kind === "image" ? t("Ver foto {number}", { number: i + 1 }) : t("Ver vídeo")}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  "flex size-14 items-center justify-center overflow-hidden rounded-md border-2 bg-secondary text-foreground",
                  i === index ? "border-primary" : "border-transparent"
                )}
              >
                {m.kind === "image" ? (
                  <img src={m.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Play className="size-4" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
