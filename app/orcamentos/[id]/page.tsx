import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { CustomerQuoteView } from "@/components/quotes/customer-quote-view"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { getCustomerQuote } from "@/lib/quotes/queries"
import { getQuoteVisit } from "@/lib/reviews/queries"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Orçamento")} | AutoGest` }
}

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/orcamentos/${encodeURIComponent(id)}`)
  const quote = await getCustomerQuote(id, user.id)
  if (!quote) notFound()
  return <CustomerQuoteView quote={quote} visit={await getQuoteVisit(quote.id)} />
}
