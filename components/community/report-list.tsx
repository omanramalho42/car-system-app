"use client"

import { useTransition } from "react"
import Link from "next/link"
import { EyeOff, ExternalLink, Check } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { resolveReports } from "@/lib/community/actions"
import type { OpenReport } from "@/lib/community/queries"
import { reportReasons } from "@/lib/community/topics"
import { msg, useI18n } from "@/lib/i18n"

const targetLabels = { post: msg("Relato"), comment: msg("Comentário"), review: msg("Avaliação") }

export function ReportList({ reports }: { reports: OpenReport[] }) {
  const { t } = useI18n()
  const [pending, startTransition] = useTransition()

  function resolve(report: OpenReport, hide: boolean) {
    startTransition(async () => {
      try {
        const result = await resolveReports(report.target, report.targetId, hide)
        if (result.ok) toast.success(hide ? t("Conteúdo escondido.") : t("Conteúdo mantido."))
        else toast.error(t(result.error))
      } catch {
        toast.error(t("Não foi possível salvar. Confira sua conexão e tente de novo."))
      }
    })
  }

  return (
    <ul className="flex flex-col gap-4">
      {reports.map((report) => (
        <li key={report.targetId} className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{t(targetLabels[report.target])}</Badge>
            {t("{count} denúncias", { count: report.total })}
          </div>
          <ul className="mt-2 flex flex-wrap gap-2">
            {reportReasons
              .filter(({ id }) => report.reasons.includes(id))
              .map(({ id, label }) => (
                <li key={id}>
                  <Badge variant="outline">{t(label)}</Badge>
                </li>
              ))}
          </ul>
          <p className="mt-3 max-h-60 overflow-y-auto whitespace-pre-line break-words text-foreground">{report.text}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="destructive" size="sm" disabled={pending} onClick={() => resolve(report, true)}>
              <EyeOff />
              {t("Esconder")}
            </Button>
            <Button variant="secondary" size="sm" disabled={pending} onClick={() => resolve(report, false)}>
              <Check />
              {t("Manter no ar")}
            </Button>
            {report.href && (
              <Button asChild variant="ghost" size="sm">
                <Link href={report.href}>
                  <ExternalLink />
                  {t("Ver na página")}
                </Link>
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
