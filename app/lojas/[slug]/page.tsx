import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { ShopReviews } from "@/components/reviews/shop-reviews"
import { ShopView } from "@/components/shops/shop-view"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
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
  const [{ t }, rating] = await Promise.all([getI18n(), getShopRating(shop.id)])

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-2 lg:px-6">
        <Button asChild variant="ghost" size="sm" className="-ms-3">
          <Link href="/lojas">
            <ArrowLeft className="rtl:rotate-180" />
            {t("Todas as lojas")}
          </Link>
        </Button>
      </div>
      {/* Itens escondidos não podem ir para o navegador de quem visita. */}
      <div className="grid min-h-[calc(100dvh-7rem)]">
        <ShopView
          shop={{ ...shop, items: shop.items.filter((item) => item.active) }}
          rating={rating}
          reviews={<ShopReviews shopId={shop.id} />}
        />
      </div>
    </>
  )
}
