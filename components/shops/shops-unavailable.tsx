"use client"

import { DatabaseZap } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useI18n } from "@/lib/i18n"

export function ShopsUnavailable({ title }: { title?: string }) {
  const { t } = useI18n()
  return (
    <Empty className="mx-auto my-16 max-w-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <DatabaseZap />
        </EmptyMedia>
        <EmptyTitle>{title ?? t("Lojas ainda não configuradas")}</EmptyTitle>
        <EmptyDescription>
          {t("Falta ligar o banco de dados neste ambiente. Seus veículos continuam disponíveis normalmente.")}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
