"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { VehicleCard, VehicleCardSkeleton } from "@/components/vehicle-card"
import { VehicleFilters, SearchBar, type FiltersState } from "@/components/vehicle-filters"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { VehiclePagination } from "@/components/vehicle-pagination"
import { setListHref } from "@/lib/list-location"
import { Car } from "lucide-react"
import { useI18n } from "@/lib/i18n"

interface VehicleModel {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  years: number[]
  popularity: number | null
}

const PAGE_SIZE = 12
const DEFAULT_SORT = "popular"

const byName = (a: VehicleModel, b: VehicleModel) =>
  `${a.makeName} ${a.modelName}`.localeCompare(`${b.makeName} ${b.modelName}`, "pt-BR", { numeric: true })
const byPopularity = (a: VehicleModel, b: VehicleModel) => (a.popularity ?? Infinity) - (b.popularity ?? Infinity)

export function VehicleList() {
  const { t } = useI18n()
  const searchParams = useSearchParams()
  const [filters, setFilters] = useState<FiltersState>(() => {
    const year = searchParams.get("year") ?? ""
    return {
      search: searchParams.get("search") ?? "",
      year: year === "all" ? "" : year,
      fuel: searchParams.get("fuel") ?? "",
      selectedMakes: searchParams.getAll("make"),
    }
  })
  const [page, setPage] = useState(() => Math.max(1, parseInt(searchParams.get("page") ?? "") || 1))
  const listTopRef = useRef<HTMLDivElement>(null)
  const [vehicles, setVehicles] = useState<VehicleModel[]>([])
  const [loading, setLoading] = useState(false)
  const [sortBy, setSortBy] = useState<string>(searchParams.get("sort") ?? DEFAULT_SORT)
  const [hasSearched, setHasSearched] = useState(false)

  const fetchVehicles = useCallback(async (isCurrent: () => boolean) => {
    setLoading(true)
    setHasSearched(true)

    try {
      const params = new URLSearchParams()
      if (filters.search) params.set("search", filters.search)
      if (filters.year) params.set("year", filters.year)
      if (filters.fuel) params.set("fuel", filters.fuel)
      filters.selectedMakes.forEach((make) => params.append("make", make))
      const res = await fetch(`/api/vehicles/models?${params}`)
      const models: VehicleModel[] = res.ok ? await res.json() : []
      if (isCurrent()) setVehicles(models)
    } catch {
      if (isCurrent()) setVehicles([])
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }, [filters.search, filters.year, filters.fuel, filters.selectedMakes])

  useEffect(() => {
    let current = true
    const timer = setTimeout(() => fetchVehicles(() => current), 500)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [fetchVehicles])

  // Keeps the list in the URL, so coming back from a vehicle returns to the same page.
  useEffect(() => {
    const params = new URLSearchParams()
    if (filters.search) params.set("search", filters.search)
    if (filters.year) params.set("year", filters.year)
    if (filters.fuel) params.set("fuel", filters.fuel)
    filters.selectedMakes.forEach((make) => params.append("make", make))
    if (sortBy !== DEFAULT_SORT) params.set("sort", sortBy)
    if (page > 1) params.set("page", String(page))
    const query = params.toString()
    const href = query ? `/explorar?${query}` : "/explorar"
    window.history.replaceState(null, "", href)
    setListHref(href)
  }, [filters, sortBy, page])

  const handleFiltersChange = (next: FiltersState) => {
    setFilters(next)
    setPage(1)
  }

  const sortedVehicles = [...vehicles].sort((a, b) => {
    switch (sortBy) {
      case "name-desc":
        return byName(b, a)
      case "make":
        return a.makeName.localeCompare(b.makeName, "pt-BR") || byPopularity(a, b) || byName(a, b)
      case "popular":
        return byPopularity(a, b) || byName(a, b)
      default:
        return byName(a, b)
    }
  })

  const pageCount = Math.max(1, Math.ceil(sortedVehicles.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const firstIndex = (currentPage - 1) * PAGE_SIZE
  const pageVehicles = sortedVehicles.slice(firstIndex, firstIndex + PAGE_SIZE)

  const handlePageChange = (next: number) => {
    setPage(next)
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <VehicleFilters
          filters={filters}
          onFiltersChange={handleFiltersChange}
          resultCount={vehicles.length}
        />
      </div>

      <div className="flex flex-1 flex-col gap-6">
        {/* Search + Mobile Filters + Sort */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex flex-1 items-center gap-3">
            <div className="flex-1">
              <SearchBar
                value={filters.search}
                onChange={(val) => handleFiltersChange({ ...filters, search: val })}
              />
            </div>
            <div className="lg:hidden">
              <VehicleFilters
                filters={filters}
                onFiltersChange={handleFiltersChange}
                resultCount={vehicles.length}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{t("Ordenar:")}</span>
            <Select
              value={sortBy}
              onValueChange={(value) => {
                setSortBy(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full bg-input text-foreground sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="popular">{t("Populares")}</SelectItem>
                <SelectItem value="name-asc">{t("Nome A-Z")}</SelectItem>
                <SelectItem value="name-desc">{t("Nome Z-A")}</SelectItem>
                <SelectItem value="make">{t("Fabricante")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div ref={listTopRef} className="scroll-mt-20">
          <h1 className="text-xl font-bold text-foreground text-balance sm:text-2xl">
            {t("Escolha seu veículo")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              t("{count} modelos vendidos no Brasil", { count: vehicles.length }),
              filters.year && t("Ano {year}", { year: filters.year }),
              !loading &&
                pageCount > 1 &&
                t("Mostrando {from} a {to}", { from: firstIndex + 1, to: firstIndex + pageVehicles.length }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: PAGE_SIZE }).map((_, i) => (
              <VehicleCardSkeleton key={i} />
            ))}
          </div>
        ) : sortedVehicles.length > 0 ? (
          <>
            <div className="grid gap-4 grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3">
              {pageVehicles.map((vehicle) => (
                <VehicleCard
                  key={`${vehicle.makeId}-${vehicle.modelId}`}
                  makeId={vehicle.makeId}
                  makeName={vehicle.makeName}
                  modelId={vehicle.modelId}
                  modelName={vehicle.modelName}
                  year={filters.year ? parseInt(filters.year) : vehicle.years[0]}
                />
              ))}
            </div>
            <VehiclePagination
              page={currentPage}
              pageCount={pageCount}
              onPageChange={handlePageChange}
            />
          </>
        ) : hasSearched ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-border bg-card py-20">
            <Car className="h-16 w-16 text-muted-foreground" />
            <h3 className="text-lg font-bold text-foreground">
              {t("Nenhum veículo encontrado")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t("Tente alterar os filtros ou termo de pesquisa")}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
