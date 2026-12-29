"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { topics } from "@/lib/community/topics"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export interface CommunityFilterValues {
  query: string
  topic: string
  sort: "recent" | "popular"
}

export function CommunityFilters({ filters }: { filters: CommunityFilterValues }) {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.query)

  function apply(changes: Partial<CommunityFilterValues>) {
    const next = { ...filters, query, ...changes }
    const params = new URLSearchParams()
    if (next.query.trim()) params.set("q", next.query.trim())
    if (next.topic) params.set("assunto", next.topic)
    if (next.sort === "popular") params.set("ordem", "populares")
    startTransition(() => router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false }))
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          apply({})
        }}
      >
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t("Buscar carro, peça ou problema")}
            placeholder={t("Carro, peça ou problema")}
            className="h-10 ps-9"
            maxLength={80}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button type="submit" className="h-10">
          {pending ? <Spinner /> : <Search />}
          {t("Buscar")}
        </Button>
        <Select value={filters.sort} onValueChange={(sort) => apply({ sort: sort as CommunityFilterValues["sort"] })}>
          <SelectTrigger aria-label={t("Ordem")} className="data-[size=default]:h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">{t("Mais recentes")}</SelectItem>
            <SelectItem value="popular">{t("Mais marcados")}</SelectItem>
          </SelectContent>
        </Select>
      </form>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("Assunto")}>
        {topics.map(({ id, label, icon: Icon }) => {
          const active = filters.topic === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => apply({ topic: active ? "" : id })}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="size-4" />
              {t(label)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
