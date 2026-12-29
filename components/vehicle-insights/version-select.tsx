"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/lib/i18n"
import type { CatalogDetails } from "@/lib/catalog"

const ANY = "any"

export function VersionSelect({
  id,
  details,
  value,
  onChange,
}: {
  id: string
  details: CatalogDetails
  value?: string
  onChange: (version: string | undefined) => void
}) {
  const { t } = useI18n()
  return (
    <Select value={value ?? ANY} onValueChange={(next) => onChange(next === ANY ? undefined : next)}>
      <SelectTrigger id={id} className="h-11 w-full bg-input text-foreground sm:h-10">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-w-[calc(100vw-2rem)]">
        <SelectItem value={ANY}>{t("Não sei a versão")}</SelectItem>
        {details.versions.map((version) => (
          <SelectItem key={version.id} value={version.name}>
            {version.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
