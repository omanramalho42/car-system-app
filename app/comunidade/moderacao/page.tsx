import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ReportList } from "@/components/community/report-list"
import { getCurrentUser } from "@/lib/auth"
import { isModerator, listOpenReports } from "@/lib/community/queries"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Moderação")} | AutoGest` }
}

export default async function ModerationPage() {
  if (!isDatabaseConfigured()) notFound()
  const user = await getCurrentUser()
  if (!user) redirect("/entrar?next=/comunidade/moderacao")
  if (!(await isModerator(user.id))) notFound()
  const [{ t }, reports] = await Promise.all([getI18n(), listOpenReports()])
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-foreground">{t("Moderação")}</h1>
      <p className="mb-6 mt-2 text-muted-foreground">
        {reports.length === 0 ? t("Nenhuma denúncia aberta.") : t("Conteúdos denunciados que esperam uma decisão.")}
      </p>
      <ReportList reports={reports} />
    </div>
  )
}
