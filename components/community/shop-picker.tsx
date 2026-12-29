"use client"

import { useEffect, useState } from "react"
import { Store, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { findShops } from "@/lib/community/actions"
import { useI18n } from "@/lib/i18n"

export interface PickedShop {
  id: string
  name: string
}

/** Escolhe uma loja publicada pelo nome. */
export function ShopPicker({
  field,
  value,
  onChange,
}: {
  field: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }
  value: PickedShop | null
  onChange: (shop: PickedShop | null) => void
}) {
  const { t } = useI18n()
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<{ query: string; shops: Awaited<ReturnType<typeof findShops>> } | null>(null)
  const term = query.trim()

  useEffect(() => {
    if (term.length < 2) return
    let current = true
    const timer = setTimeout(async () => {
      const shops = await findShops(term).catch(() => [])
      if (current) setResults({ query: term, shops })
    }, 300)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [term])

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-input py-1 pe-1 ps-3">
        <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
          <Store className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{value.name}</span>
        </span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("Trocar loja")} onClick={() => onChange(null)}>
          <X />
        </Button>
      </div>
    )
  }

  const shown = term.length >= 2 && results?.query === term ? results.shops : null
  return (
    <div className="flex flex-col gap-2">
      <Input
        {...field}
        type="search"
        autoComplete="off"
        placeholder={t("Digite o nome da loja")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
      />
      {shown && (
        <ul aria-live="polite" className="overflow-hidden rounded-md border border-border">
          {shown.length === 0 && (
            <li className="p-3 text-sm text-muted-foreground">
              {t("Nenhuma loja com esse nome no mapa. Você pode publicar sem escolher.")}
            </li>
          )}
          {shown.map((shop) => (
            <li key={shop.id}>
              <button
                type="button"
                onClick={() => onChange({ id: shop.id, name: shop.name })}
                className="flex w-full flex-wrap justify-between gap-x-3 px-3 py-2.5 text-start text-sm text-foreground hover:bg-secondary"
              >
                <span className="break-words">{shop.name}</span>
                <span className="text-muted-foreground">
                  {shop.city} - {shop.state}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
