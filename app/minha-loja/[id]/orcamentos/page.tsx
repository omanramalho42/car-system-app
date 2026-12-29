import type { Metadata } from "next"
import { QuoteList } from "@/components/quotes/quote-list"
import { getI18n } from "@/lib/i18n/server"
import { listShopQuotes } from "@/lib/quotes/queries"
import { requireOwner } from "@/lib/shops/access"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Orçamentos")} | AutoGest` }
}

export default async function ShopQuotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { shop } = await requireOwner((await params).id)
  const [{ t }, quotes] = await Promise.all([getI18n(), listShopQuotes(shop.id)])

  return (
    <div className="max-w-3xl">
      {quotes.length === 0 ? (
        <p className="max-w-prose text-muted-foreground">
          {t("Quando um cliente pedir um orçamento pela página da loja, o pedido aparece aqui.")}
        </p>
      ) : (
        <QuoteList
          viewer="shop"
          quotes={quotes.map(({ customer, ...quote }) => ({
            ...quote,
            party: customer.name,
            href: `/minha-loja/${shop.id}/orcamentos/${quote.id}`,
          }))}
        />
      )}
    </div>
  )
}
