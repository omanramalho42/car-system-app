import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Plus, Store } from "lucide-react"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { listMyShops } from "@/lib/shops/queries"

export const metadata: Metadata = { title: "Minha loja | AutoGest" }

export default async function MyShopsPage() {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const user = await getCurrentUser()
  if (!user) redirect("/entrar?next=/minha-loja")
  const { t } = await getI18n()
  const shops = await listMyShops(user.id)

  if (shops.length === 0) {
    return (
      <Empty className="mx-auto my-12 max-w-xl">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Store />
          </EmptyMedia>
          <EmptyTitle>{t("Coloque sua loja no mapa")}</EmptyTitle>
          <EmptyDescription>
            {t("Cadastre a empresa pelo CNPJ, monte o catálogo com fotos e vídeos e apareça para quem procura seus serviços.")}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="lg">
            <Link href="/minha-loja/nova">{t("Cadastrar minha loja")}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">{t("Minhas lojas")}</h1>
        <Button asChild variant="outline">
          <Link href="/minha-loja/nova">
            <Plus />
            {t("Outra loja")}
          </Link>
        </Button>
      </div>
      <ul className="flex flex-col gap-3">
        {shops.map((shop) => (
          <li key={shop.id}>
            <Link
              href={`/minha-loja/${shop.id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary"
            >
              <span className="min-w-0">
                <span className="block break-words font-bold text-foreground">{shop.name}</span>
                <span className="text-sm text-muted-foreground">
                  {shop.city} - {shop.state}
                </span>
              </span>
              {shop.role === "operator" ? (
                <Badge variant="secondary">{t("Operador")}</Badge>
              ) : (
                <Badge variant={shop.published ? "default" : "secondary"}>{shop.published ? t("No mapa") : t("Rascunho")}</Badge>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
