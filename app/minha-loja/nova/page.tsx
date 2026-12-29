import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { NewShop } from "@/components/shops/new-shop"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

export const metadata: Metadata = { title: "Cadastrar loja | AutoGest" }

export default async function NewShopPage() {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  if (!(await getCurrentUser())) redirect("/entrar?next=/minha-loja/nova")
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("Cadastrar loja")}</h1>
      <NewShop />
    </div>
  )
}
