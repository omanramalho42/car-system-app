import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

export const metadata: Metadata = { title: "Entrar | AutoGest" }

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams
  // Só caminhos internos: "//site.com" e "/\site.com" levariam para fora do app.
  const target = typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/minha-loja"
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  if (await getCurrentUser()) redirect(target)
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold text-foreground">{t("Sua conta")}</h1>
      <p className="mb-6 mt-2 text-muted-foreground">
        {t("A mesma conta serve para seus veículos e para a sua loja. Para pesquisar lojas, não precisa entrar.")}
      </p>
      <AuthForm next={target} />
    </div>
  )
}
