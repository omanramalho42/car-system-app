import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { RequestForm } from "@/components/quotes/request-form"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { getPublicShop } from "@/lib/shops/queries"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Pedir orçamento")} | AutoGest` }
}

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ item?: string | string[] }> }

export default async function RequestQuotePage({ params, searchParams }: Props) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const [{ slug }, { item: itemId }, user] = await Promise.all([params, searchParams, getCurrentUser()])
  if (!user) {
    const query = typeof itemId === "string" ? `?item=${encodeURIComponent(itemId)}` : ""
    redirect(`/entrar?next=${encodeURIComponent(`/lojas/${slug}/orcamento${query}`)}`)
  }
  const shop = await getPublicShop(slug)
  if (!shop) notFound()
  const { t } = await getI18n()
  const item = shop.items.find((i) => i.id === itemId && i.active)

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="-ms-3 mb-4">
        <Link href={`/lojas/${shop.slug}`}>
          <ArrowLeft className="rtl:rotate-180" />
          {shop.name}
        </Link>
      </Button>
      <h1 className="text-2xl font-bold text-foreground">{t("Pedir orçamento")}</h1>
      <p className="mb-6 mt-2 max-w-prose text-muted-foreground">
        {t("A oficina {shop} recebe seu nome, os dados do carro e a descrição, e responde com os serviços e as peças.", {
          shop: shop.name,
        })}
      </p>
      <RequestForm
        slug={shop.slug}
        initialProblem={item ? t("Quero um orçamento para: {item}.", { item: item.name }) : ""}
      />
    </div>
  )
}
