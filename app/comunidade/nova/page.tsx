import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { PostForm } from "@/components/community/post-form"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Escrever relato")} | AutoGest` }
}

export default async function NewPostPage() {
  const { t } = await getI18n()
  if (!isDatabaseConfigured()) return <ShopsUnavailable title={t("Comunidade ainda não configurada")} />
  if (!(await getCurrentUser())) redirect("/entrar?next=/comunidade/nova")
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("Escrever relato")}</h1>
      <PostForm />
    </div>
  )
}
