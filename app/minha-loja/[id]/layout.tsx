import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { PublishButton } from "@/components/shops/publish-button"
import { ShopNav } from "@/components/shops/shop-nav"
import { Button } from "@/components/ui/button"
import { getI18n } from "@/lib/i18n/server"
import { countNewQuotes } from "@/lib/quotes/queries"
import { requireMember } from "@/lib/shops/access"
import { formatCnpj } from "@/lib/shops/cnpj"

export const metadata: Metadata = { title: "Minha loja | AutoGest" }

export default async function ShopPanelLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>
  children: React.ReactNode
}) {
  const { shop, role } = await requireMember((await params).id)
  const [{ t }, newQuotes] = await Promise.all([getI18n(), role === "owner" ? countNewQuotes(shop.id) : 0])
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-foreground">{shop.name}</h1>
          <p className="text-sm text-muted-foreground">
            {role === "owner"
              ? t("{name}, CNPJ {cnpj}", { name: shop.legalName, cnpj: formatCnpj(shop.cnpj) })
              : t("Você entrou como operador")}
          </p>
        </div>
        {role === "owner" && (
          <div className="flex flex-wrap items-center gap-2">
            {shop.published && (
              <Button asChild variant="outline">
                <Link href={`/lojas/${shop.slug}`}>
                  <ExternalLink />
                  {t("Ver página")}
                </Link>
              </Button>
            )}
            <PublishButton shopId={shop.id} published={shop.published} />
          </div>
        )}
      </div>
      <ShopNav shopId={shop.id} role={role} newQuotes={newQuotes} />
      {children}
    </div>
  )
}
