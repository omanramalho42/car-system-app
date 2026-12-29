"use client"

import Link from "next/link"
import { BadgeCheck, ClipboardList, MessageCircle, Navigation, Phone } from "lucide-react"
import { RatingSummary } from "@/components/reviews/stars"
import { Button } from "@/components/ui/button"
import { formatDay } from "@/lib/dates"
import { useI18n } from "@/lib/i18n"
import { formatCnpj } from "@/lib/shops/cnpj"
import { formatPhone, formatZip } from "@/lib/shops/format"
import { weekdays } from "@/lib/shops/opening-hours"
import type { ShopWithCatalog } from "@/lib/shops/queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import { backgroundStyle, themeColors, type ShopTheme } from "@/lib/shops/theme"
import { cn } from "@/lib/utils"
import { ShopCatalog } from "./shop-catalog"

type Rating = { average: number | null; total: number }

/**
 * Página pública da loja, também usada como prévia na personalização. As quebras seguem a largura do
 * contêiner, e não a da tela, para a prévia de celular mostrar o mesmo que um celular.
 */
export function ShopView({
  shop,
  theme = shop.theme,
  rating,
  reviews,
}: {
  shop: ShopWithCatalog
  theme?: ShopTheme
  /** Nota e avaliações só existem na página pública; a prévia fica sem elas. */
  rating?: Rating
  reviews?: React.ReactNode
}) {
  const items = shop.items.filter((item) => item.active)
  const photos = items.flatMap((item) => item.media.filter((m) => m.kind === "image").map((m) => m.url))
  const colors = themeColors(theme)
  const catalog = (
    <>
      <ShopCatalog
        items={items}
        shopName={shop.name}
        shopSlug={shop.slug}
        whatsapp={shop.whatsapp}
        colors={colors}
      />
      {reviews}
    </>
  )

  return (
    <div className="@container relative isolate min-h-full bg-background text-foreground" style={colors}>
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="sticky top-0 h-[var(--view-height,100dvh)] max-h-full" style={backgroundStyle(theme)} />
      </div>

      {theme.layout === "cover" && (
        <>
          <Cover url={theme.coverUrl ?? photos[0]} className="h-44 w-full @3xl:h-72" />
          <div className="mx-auto max-w-6xl px-4 pb-12 @5xl:px-6">
            <div className="relative -mt-10 mb-8 flex flex-col gap-4 @3xl:-mt-14 @3xl:flex-row @3xl:items-end">
              <Logo shop={shop} theme={theme} className="size-24 @3xl:size-32" />
              <Heading shop={shop} rating={rating} />
            </div>
            <Columns shop={shop}>{catalog}</Columns>
          </div>
        </>
      )}

      {theme.layout === "side" && (
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 @4xl:grid-cols-[18rem_1fr] @5xl:px-6">
          <div className="flex min-w-0 flex-col gap-6">
            <Logo shop={shop} theme={theme} className="size-28" />
            <Heading shop={shop} rating={rating} />
            <Contacts shop={shop} />
            <Details shop={shop} className="hidden @4xl:flex" />
          </div>
          <div className="flex min-w-0 flex-col gap-8">
            {theme.coverUrl && <Cover url={theme.coverUrl} className="aspect-[16/9] w-full rounded-2xl @4xl:aspect-[21/9]" />}
            <Description shop={shop} />
            {catalog}
          </div>
          <Details shop={shop} className="@4xl:hidden" />
        </div>
      )}

      {theme.layout === "gallery" && (
        <div className="mx-auto max-w-6xl px-4 py-8 @5xl:px-6">
          <div className="mb-6 flex items-center gap-4">
            <Logo shop={shop} theme={theme} className="size-16 @3xl:size-20" />
            <Heading shop={shop} rating={rating} />
          </div>
          <Mosaic urls={[...new Set([...(theme.coverUrl ? [theme.coverUrl] : []), ...photos])].slice(0, 5)} />
          <div className="mt-8">
            <Columns shop={shop}>{catalog}</Columns>
          </div>
        </div>
      )}
    </div>
  )
}

/** Em telas estreitas os contatos sobem para antes do catálogo, e o endereço e o horário vão para o fim. */
function Columns({ shop, children }: { shop: ShopWithCatalog; children: React.ReactNode }) {
  return (
    <div className="grid gap-8 @5xl:grid-cols-[1fr_19rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <Description shop={shop} />
        <Contacts shop={shop} className="@5xl:hidden" />
        {children}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <Contacts shop={shop} className="hidden @5xl:flex" />
        <Details shop={shop} />
      </div>
    </div>
  )
}

function Cover({ url, className }: { url: string | undefined; className: string }) {
  return url ? (
    <img src={url} alt="" className={cn("object-cover", className)} />
  ) : (
    <div
      className={className}
      style={{
        backgroundImage: "linear-gradient(120deg, color-mix(in oklch, var(--primary) 70%, black), color-mix(in oklch, var(--primary) 25%, black))",
      }}
    />
  )
}

function Logo({ shop, theme, className }: { shop: ShopWithCatalog; theme: ShopTheme; className: string }) {
  const frame = cn("shrink-0 rounded-2xl border-4 border-background", className)
  return theme.logoUrl ? (
    <img src={theme.logoUrl} alt="" className={cn("bg-card object-cover", frame)} />
  ) : (
    <div
      aria-hidden
      className={cn("flex items-center justify-center bg-primary text-4xl font-bold text-primary-foreground", frame)}
    >
      {shop.name.charAt(0).toUpperCase()}
    </div>
  )
}

function Heading({ shop, rating }: { shop: ShopWithCatalog; rating?: Rating }) {
  const { t } = useI18n()
  return (
    <div className="min-w-0">
      <h1 className="break-words text-2xl font-bold text-balance @3xl:text-3xl">{shop.name}</h1>
      <p className="mt-1 text-sm text-muted-foreground @3xl:text-base">
        {shop.specialties.map((s) => t(specialtyLabel(s.specialty))).join(", ")}
      </p>
      {rating && rating.average !== null && (
        <a href="#avaliacoes" className="mt-1 inline-block hover:underline">
          <RatingSummary average={rating.average} total={rating.total} />
        </a>
      )}
    </div>
  )
}

function Description({ shop }: { shop: ShopWithCatalog }) {
  if (!shop.description) return null
  return <p className="max-w-prose whitespace-pre-line break-words">{shop.description}</p>
}

/** Mosaico que se ajusta a qualquer quantidade de fotos, de uma a cinco. */
function Mosaic({ urls }: { urls: string[] }) {
  if (urls.length === 0) return <Cover url={undefined} className="h-44 w-full rounded-2xl @3xl:h-72" />
  return (
    <div
      className={cn(
        "grid h-56 gap-2 overflow-hidden rounded-2xl @3xl:h-96",
        urls.length > 1 && "grid-cols-3 @3xl:grid-cols-4",
        urls.length > 2 && "grid-rows-2"
      )}
    >
      {urls.map((url, index) => (
        <img
          key={url}
          src={url}
          alt=""
          className={cn(
            "h-full min-h-0 w-full object-cover",
            urls.length > 1 && index === 0 && "col-span-2",
            urls.length > 2 && index === 0 && "row-span-2",
            // No celular cabem três fotos; na tela larga, a primeira ocupa metade e as outras dividem o resto.
            index > 2 && "hidden @3xl:block",
            urls.length === 2 && index === 1 && "@3xl:col-span-2",
            urls.length === 3 && index > 0 && "@3xl:col-span-2",
            urls.length === 4 && index === 3 && "@3xl:col-span-2"
          )}
        />
      ))}
    </div>
  )
}

function Contacts({ shop, className }: { shop: ShopWithCatalog; className?: string }) {
  const { t } = useI18n()
  return (
      <div className={cn("flex flex-col gap-2", className)}>
        <Button asChild size="lg">
          <Link href={`/lojas/${shop.slug}/orcamento`}>
            <ClipboardList />
            {t("Pedir orçamento")}
          </Link>
        </Button>
        {shop.whatsapp && (
          <Button asChild size="lg" variant="secondary">
            <a href={`https://wa.me/55${shop.whatsapp}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle />
              {t("Chamar no WhatsApp")}
            </a>
          </Button>
        )}
        <Button asChild size="lg" variant="secondary">
          <a href={`tel:+55${shop.phone}`}>
            <Phone />
            {formatPhone(shop.phone)}
          </a>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lng}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation />
            {t("Como chegar")}
          </a>
        </Button>
      </div>
  )
}

function Details({ shop, className }: { shop: ShopWithCatalog; className?: string }) {
  const { t, locale } = useI18n()
  const address = [`${shop.street}, ${shop.number}`, shop.complement, shop.district].filter(Boolean).join(", ")
  return (
    <aside className={cn("flex min-w-0 flex-col gap-6", className)}>
      <section>
        <h2 className="mb-2 font-bold">{t("Endereço")}</h2>
        <address className="break-words text-sm not-italic leading-relaxed text-muted-foreground">
          {address}
          <br />
          {shop.city} - {shop.state}, {formatZip(shop.zip)}
        </address>
      </section>
      <section>
        <h2 className="mb-2 font-bold">{t("Horário")}</h2>
        <dl className="flex flex-col gap-1 text-sm">
          {weekdays.map((name, index) => {
            const day = shop.openingHours[index]
            return (
              <div key={name} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{t(name)}</dt>
                <dd className="tabular-nums">
                  {day ? t("{open} às {close}", { open: day.open, close: day.close }) : t("Fechado")}
                </dd>
              </div>
            )
          })}
        </dl>
      </section>
      <section className="flex gap-2 text-sm text-muted-foreground">
        <BadgeCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="min-w-0 break-words">
          {shop.legalName}
          <br />
          {t("CNPJ {cnpj}, ativo na Receita Federal em {date}", {
            cnpj: formatCnpj(shop.cnpj),
            date: formatDay(shop.cnpjCheckedAt, locale),
          })}
        </p>
      </section>
    </aside>
  )
}
