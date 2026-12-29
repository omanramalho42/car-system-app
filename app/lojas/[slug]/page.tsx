import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, BadgeCheck, ClipboardList, MessageCircle, Navigation, Phone } from "lucide-react"
import { ShopReviews } from "@/components/reviews/shop-reviews"
import { RatingSummary } from "@/components/reviews/stars"
import { ShopCatalog } from "@/components/shops/shop-catalog"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { isDatabaseConfigured } from "@/lib/db"
import { formatCnpj } from "@/lib/shops/cnpj"
import { formatPhone, formatZip } from "@/lib/shops/format"
import { weekdays } from "@/lib/shops/opening-hours"
import { getShopRating } from "@/lib/reviews/queries"
import { getPublicShop } from "@/lib/shops/queries"
import { specialtyLabel } from "@/lib/shops/specialties"

type Props = { params: Promise<{ slug: string }> }

const loadShop = cache(async (slug: string) => (isDatabaseConfigured() ? getPublicShop(slug) : undefined))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await loadShop((await params).slug)
  if (!shop) return { title: "Loja | AutoGest" }
  return {
    title: `${shop.name}, ${shop.city} | AutoGest`,
    description: shop.description || shop.specialties.map((s) => specialtyLabel(s.specialty)).join(", "),
  }
}

export default async function ShopPage({ params }: Props) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const shop = await loadShop((await params).slug)
  if (!shop) notFound()

  const rating = await getShopRating(shop.id)
  const address = [`${shop.street}, ${shop.number}`, shop.complement, shop.district].filter(Boolean).join(", ")
  const items = shop.items.filter((item) => item.active)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
      <Button asChild variant="ghost" size="sm" className="-ml-3 mb-4">
        <Link href="/lojas">
          <ArrowLeft />
          Todas as lojas
        </Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-bold text-foreground">{shop.name}</h1>
          {rating.average !== null && (
            <a href="#avaliacoes" className="mt-2 inline-block hover:underline">
              <RatingSummary average={rating.average} total={rating.total} />
            </a>
          )}
          <p className="mt-2 text-muted-foreground">
            {shop.specialties.map((s) => specialtyLabel(s.specialty)).join(", ")}
          </p>
          {shop.description && (
            <p className="mt-4 max-w-prose whitespace-pre-line break-words text-foreground">{shop.description}</p>
          )}
          <div className="mt-8">
            <ShopCatalog items={items} shopName={shop.name} shopSlug={shop.slug} whatsapp={shop.whatsapp} />
          </div>
          <ShopReviews shopId={shop.id} />
        </div>

        <aside className="flex flex-col gap-6 lg:order-none">
          <div className="flex flex-col gap-2">
            <Button asChild size="lg">
              <Link href={`/lojas/${shop.slug}/orcamento`}>
                <ClipboardList />
                Pedir orçamento
              </Link>
            </Button>
            {shop.whatsapp && (
              <Button asChild size="lg" variant="secondary">
                <a href={`https://wa.me/55${shop.whatsapp}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle />
                  Chamar no WhatsApp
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
                Como chegar
              </a>
            </Button>
          </div>
          <section>
            <h2 className="mb-2 font-bold text-foreground">Endereço</h2>
            <address className="text-sm not-italic leading-relaxed text-muted-foreground">
              {address}
              <br />
              {shop.city} - {shop.state}, {formatZip(shop.zip)}
            </address>
          </section>
          <section>
            <h2 className="mb-2 font-bold text-foreground">Horário</h2>
            <dl className="flex flex-col gap-1 text-sm">
              {weekdays.map((name, index) => {
                const day = shop.openingHours[index]
                return (
                  <div key={name} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{name}</dt>
                    <dd className="tabular-nums text-foreground">{day ? `${day.open} às ${day.close}` : "Fechado"}</dd>
                  </div>
                )
              })}
            </dl>
          </section>
          <section className="flex gap-2 text-sm text-muted-foreground">
            <BadgeCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              {shop.legalName}
              <br />
              CNPJ {formatCnpj(shop.cnpj)}, ativo na Receita Federal em{" "}
              {shop.cnpjCheckedAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
