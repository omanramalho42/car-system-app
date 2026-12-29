"use client"

import { Languages } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useI18n } from "@/lib/i18n"
import { localeName, locales, type Locale } from "@/lib/i18n/locales"
import { cn } from "@/lib/utils"

export function LanguageSelect({ className }: { className?: string }) {
  const { t, locale, setLocale, changing } = useI18n()

  return (
    <Select value={locale} onValueChange={(value) => setLocale(value as Locale)} disabled={changing}>
      <SelectTrigger size="sm" aria-label={t("Idioma")} className={cn("text-foreground", className)}>
        <Languages className="h-4 w-4" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((option) => (
          <SelectItem key={option} value={option} lang={option}>
            {localeName(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
