import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ClipboardList } from "lucide-react"
import { QuoteList } from "@/components/quotes/quote-list"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { listCustomerQuotes } from "@/lib/quotes/queries"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Meus orçamentos")} | AutoGest` }
}

export default async function MyQuotesPage() {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const user = await getCurrentUser()
  if (!user) redirect("/entrar?next=/orcamentos")
  const [{ t }, quotes] = await Promise.all([getI18n(), listCustomerQuotes(user.id)])

  if (quotes.length === 0) {
    return (
      <Empty className="mx-auto my-12 max-w-xl">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ClipboardList />
          </EmptyMedia>
          <EmptyTitle>{t("Nenhum orçamento ainda")}</EmptyTitle>
          <EmptyDescription>
            {t("Escolha uma loja no mapa e conte o que o carro precisa. A resposta aparece aqui.")}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="lg">
            <Link href="/lojas">{t("Procurar lojas")}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("Meus orçamentos")}</h1>
      <QuoteList
        viewer="customer"
        quotes={quotes.map(({ shop, ...quote }) => ({
          ...quote,
          // A validade do rascunho também é da oficina até o envio.
          validUntil: quote.status === "requested" ? null : quote.validUntil,
          party: shop.name,
          href: `/orcamentos/${quote.id}`,
        }))}
      />
    </div>
  )
}
