import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ShopQuoteView } from "@/components/quotes/shop-quote-view"
import { getI18n } from "@/lib/i18n/server"
import { isPricewiseConfigured } from "@/lib/parts/pricewise"
import { getShopQuote, listQuoteTemplates } from "@/lib/quotes/queries"
import { getQuoteVisit } from "@/lib/reviews/queries"
import { requireOwnedShop } from "@/lib/shops/access"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Orçamento")} | AutoGest` }
}

export default async function ShopQuotePage({ params }: { params: Promise<{ id: string; quoteId: string }> }) {
  const { id, quoteId } = await params
  const shop = await requireOwnedShop(id)
  const [quote, templates] = await Promise.all([getShopQuote(shop.id, quoteId), listQuoteTemplates(shop.id)])
  if (!quote) notFound()
  const visit = await getQuoteVisit(quote.id)
  return (
    <ShopQuoteView
      shop={{ id: shop.id, name: shop.name, specialties: shop.specialties.map((s) => s.specialty) }}
      quote={quote}
      visit={visit}
      templates={templates}
      partPrices={isPricewiseConfigured()}
    />
  )
}
