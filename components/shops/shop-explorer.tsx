"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ListFilter, LocateFixed, Map as MapIcon, MapPin, Search, Store, X } from "lucide-react"
import { toast } from "sonner"
import { RatingSummary } from "@/components/reviews/stars"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n"
import { formatDistance, formatPrice } from "@/lib/shops/format"
import type { ShopResult } from "@/lib/shops/queries"
import { specialties, specialtyLabel } from "@/lib/shops/specialties"
import { cn } from "@/lib/utils"

const ShopsMap = dynamic(() => import("./shops-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

export interface ExplorerFilters {
  query: string
  specialty: string
  near: { lat: number; lng: number; radiusKm: number } | null
}

export const RADIUS_OPTIONS = [5, 10, 25, 50, 100]

export function ShopExplorer({ shops, filters }: { shops: ShopResult[]; filters: ExplorerFilters }) {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.query)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [view, setView] = useState<"list" | "map">("list")
  const [locating, setLocating] = useState(false)
  const cards = useRef(new Map<string, HTMLLIElement>())
  const lat = filters.near?.lat
  const lng = filters.near?.lng
  const nearPoint = useMemo(() => (lat !== undefined && lng !== undefined ? { lat, lng } : null), [lat, lng])

  function apply(changes: Partial<ExplorerFilters>) {
    const next = { ...filters, query, ...changes }
    const params = new URLSearchParams()
    if (next.query.trim()) params.set("q", next.query.trim())
    if (next.specialty) params.set("especialidade", next.specialty)
    if (next.near) {
      // Três casas decimais dão cerca de 100 m: basta para a distância e não expõe o endereço no link.
      params.set("lat", next.near.lat.toFixed(3))
      params.set("lng", next.near.lng.toFixed(3))
      params.set("raio", String(next.near.radiusKm))
    }
    setSelectedId(null)
    startTransition(() => router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false }))
  }

  function locate() {
    if (!navigator.geolocation) {
      toast.error(t("Seu navegador não informa a localização. Busque pela cidade."))
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        apply({ near: { lat: coords.latitude, lng: coords.longitude, radiusKm: 25 } })
      },
      () => {
        setLocating(false)
        toast.error(t("Não consegui sua localização. Libere o acesso no navegador ou busque pela cidade."))
      },
      { timeout: 10_000, maximumAge: 300_000 }
    )
  }

  useEffect(() => {
    if (selectedId) cards.current.get(selectedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [selectedId])

  const selected = shops.find((shop) => shop.id === selectedId)
  const hasFilters = Boolean(filters.query || filters.specialty || filters.near)

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-4rem)]">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-foreground">{t("Lojas e serviços")}</h1>
          <Button asChild variant="outline" size="sm">
            <Link href="/minha-loja">
              <Store />
              {t("Tenho uma loja")}
            </Link>
          </Button>
        </div>
        <form
          role="search"
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            apply({})
          }}
        >
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={t("Buscar serviço, produto, loja ou cidade")}
              placeholder={t("Serviço, produto, loja ou cidade")}
              className="h-10 pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Button type="submit" className="h-10">
            {pending ? <Spinner /> : <Search />}
            {t("Buscar")}
          </Button>
          {filters.near ? (
            <div className="flex gap-1">
              <Select
                value={String(filters.near.radiusKm)}
                onValueChange={(value) => apply({ near: { ...filters.near!, radiusKm: Number(value) } })}
              >
                <SelectTrigger aria-label={t("Distância máxima")} className="data-[size=default]:h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RADIUS_OPTIONS.map((km) => (
                    <SelectItem key={km} value={String(km)}>
                      {t("Até {km} km", { km })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="secondary"
                size="icon-lg"
                aria-label={t("Parar de usar minha localização")}
                onClick={() => apply({ near: null })}
              >
                <X />
              </Button>
            </div>
          ) : (
            <Button type="button" variant="secondary" className="h-10" onClick={locate} disabled={locating}>
              {locating ? <Spinner /> : <LocateFixed />}
              {t("Perto de mim")}
            </Button>
          )}
        </form>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:-mx-6 lg:px-6" role="group" aria-label={t("Especialidade")}>
          {specialties.map(({ id, label, icon: Icon }) => {
            const active = filters.specialty === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => apply({ specialty: active ? "" : id })}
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

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[26rem_1fr]">
        <div className={cn("min-h-0 lg:block lg:overflow-y-auto lg:border-r lg:border-border", view === "map" && "hidden")}>
          <p className="px-4 pt-4 text-sm text-muted-foreground lg:px-6" aria-live="polite">
            {t("{count} lojas encontradas", { count: shops.length })}
          </p>
          {shops.length === 0 ? (
            <div className="flex flex-col items-start gap-3 px-4 py-6 lg:px-6">
              <p className="text-foreground">
                {hasFilters
                  ? t("Nenhuma loja atende a esta busca. Tente outro termo ou uma distância maior.")
                  : t("Ainda não há lojas publicadas. A sua pode ser a primeira.")}
              </p>
              {hasFilters ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("")
                    apply({ query: "", specialty: "", near: null })
                  }}
                >
                  {t("Limpar busca")}
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/minha-loja/nova">{t("Cadastrar minha loja")}</Link>
                </Button>
              )}
            </div>
          ) : (
            <ul className={cn("flex flex-col gap-3 p-4 pb-24 transition-opacity lg:px-6 lg:pb-6", pending && "opacity-60")}>
              {shops.map((shop) => (
                <li
                  key={shop.id}
                  ref={(element) => {
                    if (element) cards.current.set(shop.id, element)
                    else cards.current.delete(shop.id)
                  }}
                >
                  <ShopCard shop={shop} selected={shop.id === selectedId} onShowOnMap={() => {
                    setSelectedId(shop.id)
                    setView("map")
                  }} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={cn("relative h-[calc(100dvh-4rem)] lg:block lg:h-auto", view === "list" && "hidden")}>
          <ShopsMap shops={shops} near={nearPoint} selectedId={selectedId} onSelect={setSelectedId} />
          {selected && (
            <div className="absolute inset-x-3 bottom-20 lg:hidden">
              <ShopCard shop={selected} selected />
            </div>
          )}
        </div>
      </div>

      <Button
        className="fixed bottom-5 left-1/2 z-40 h-11 -translate-x-1/2 rounded-full px-5 shadow-lg lg:hidden"
        onClick={() => setView(view === "list" ? "map" : "list")}
      >
        {view === "list" ? <MapIcon /> : <ListFilter />}
        {view === "list" ? t("Ver mapa") : t("Ver lista")}
      </Button>
    </div>
  )
}

function ShopCard({
  shop,
  selected,
  onShowOnMap,
}: {
  shop: ShopResult
  selected: boolean
  onShowOnMap?: () => void
}) {
  const i18n = useI18n()
  const { t } = i18n
  return (
    <article
      className={cn("rounded-xl border bg-card p-4 transition-colors", selected ? "border-primary" : "border-border")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-foreground">
            <Link href={`/lojas/${shop.slug}`} className="break-words hover:underline">
              {shop.name}
            </Link>
          </h2>
          <p className="text-sm text-muted-foreground">
            {shop.district}, {shop.city} - {shop.state}
          </p>
          {shop.rating !== null && <RatingSummary average={shop.rating} total={shop.reviewCount} className="mt-1" />}
        </div>
        {onShowOnMap && (
          <Button variant="secondary" size="sm" onClick={onShowOnMap} aria-label={t("Mostrar {name} no mapa", { name: shop.name })}>
            <MapPin />
            {shop.distanceKm === null ? t("Mapa") : formatDistance(shop.distanceKm, i18n)}
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{shop.specialties.map((id) => t(specialtyLabel(id))).join(", ")}</p>
      {shop.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
          {shop.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 text-sm">
              {item.image && <img src={item.image} alt="" className="size-10 shrink-0 rounded-md object-cover" />}
              <span className="min-w-0 flex-1 truncate text-foreground">{item.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{formatPrice(item, i18n)}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
