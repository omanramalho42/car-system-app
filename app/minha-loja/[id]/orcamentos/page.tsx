import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { QuoteList } from "@/components/quotes/quote-list"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { listShopQuotes } from "@/lib/quotes/queries"
import { getOwnedShop } from "@/lib/shops/queries"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Orçamentos")} | AutoGest` }
}

export default async function ShopQuotesPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/minha-loja/${encodeURIComponent(id)}/orcamentos`)
  const shop = await getOwnedShop(id, user.id)
  if (!shop) notFound()
  const [{ t }, quotes] = await Promise.all([getI18n(), listShopQuotes(shop.id)])

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="-ms-3 mb-4">
        <Link href={`/minha-loja/${shop.id}`}>
          <ArrowLeft className="rtl:rotate-180" />
          {shop.name}
        </Link>
      </Button>
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("Orçamentos")}</h1>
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
