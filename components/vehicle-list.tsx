"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { VehicleCard, VehicleCardSkeleton } from "@/components/vehicle-card"
import { VehicleFilters, SearchBar, type FiltersState } from "@/components/vehicle-filters"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Car } from "lucide-react"

interface VehicleModel {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
}

export function VehicleList() {
  const [filters, setFilters] = useState<FiltersState>({
    search: "",
    year: "2024",
    vehicleType: "",
    selectedMakes: [],
  })
  const [vehicles, setVehicles] = useState<VehicleModel[]>([])
  const [loading, setLoading] = useState(false)
  const [sortBy, setSortBy] = useState<string>("name-asc")
  const [hasSearched, setHasSearched] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  const fetchVehicles = useCallback(async () => {
    const makesToSearch =
      filters.selectedMakes.length > 0
        ? filters.selectedMakes
        : filters.search
          ? [filters.search]
          : ["TOYOTA", "HONDA", "FORD", "BMW", "MERCEDES-BENZ", "CHEVROLET", "AUDI", "TESLA", "PORSCHE", "NISSAN"]

    setLoading(true)
    setHasSearched(true)

    try {
      const allResults = await Promise.all(
        makesToSearch.map(async (make) => {
          const params = new URLSearchParams({ make })
          if (filters.year) params.set("year", filters.year)
          if (filters.vehicleType) params.set("vehicleType", filters.vehicleType)
          const res = await fetch(`/api/vehicles/models?${params.toString()}`)
          if (!res.ok) return []
          return res.json()
        })
      )
      const combined: VehicleModel[] = allResults.flat()

      const unique = combined.filter(
        (v, i, arr) =>
          arr.findIndex(
            (o) => o.makeId === v.makeId && o.modelId === v.modelId
          ) === i
      )

      if (filters.search && filters.selectedMakes.length === 0) {
        const lower = filters.search.toLowerCase()
        const filtered = unique.filter(
          (v) =>
            v.makeName.toLowerCase().includes(lower) ||
            v.modelName.toLowerCase().includes(lower)
        )
        setVehicles(filtered)
      } else {
        setVehicles(unique)
      }
    } catch {
      setVehicles([])
    } finally {
      setLoading(false)
    }
  }, [filters.search, filters.year, filters.vehicleType, filters.selectedMakes])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      fetchVehicles()
    }, 500)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [fetchVehicles])

  const sortedVehicles = [...vehicles].sort((a, b) => {
    switch (sortBy) {
      case "name-asc":
        return `${a.makeName} ${a.modelName}`.localeCompare(
          `${b.makeName} ${b.modelName}`
        )
      case "name-desc":
        return `${b.makeName} ${b.modelName}`.localeCompare(
          `${a.makeName} ${a.modelName}`
        )
      case "make":
        return a.makeName.localeCompare(b.makeName)
      default:
        return 0
    }
  })

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <VehicleFilters
          filters={filters}
          onFiltersChange={setFilters}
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
                onChange={(val) => setFilters({ ...filters, search: val })}
              />
            </div>
            <div className="lg:hidden">
              <VehicleFilters
                filters={filters}
                onFiltersChange={setFilters}
                resultCount={vehicles.length}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">Ordenar:</span>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-full bg-input text-foreground sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name-asc">Nome A-Z</SelectItem>
                <SelectItem value="name-desc">Nome Z-A</SelectItem>
                <SelectItem value="make">Fabricante</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <h1 className="text-xl font-bold text-foreground text-balance sm:text-2xl">
            Escolha seu veiculo
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {vehicles.length} veiculos disponiveis
            {filters.year && ` - Ano ${filters.year}`}
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <VehicleCardSkeleton key={i} />
            ))}
          </div>
        ) : sortedVehicles.length > 0 ? (
          <div className="grid gap-4 grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3">
            {sortedVehicles.map((vehicle) => (
              <VehicleCard
                key={`${vehicle.makeId}-${vehicle.modelId}`}
                makeId={vehicle.makeId}
                makeName={vehicle.makeName}
                modelId={vehicle.modelId}
                modelName={vehicle.modelName}
                year={filters.year ? parseInt(filters.year) : 2024}
                vehicleType={filters.vehicleType || undefined}
              />
            ))}
          </div>
        ) : hasSearched ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-border bg-card py-20">
            <Car className="h-16 w-16 text-muted-foreground" />
            <h3 className="text-lg font-bold text-foreground">
              Nenhum veiculo encontrado
            </h3>
            <p className="text-sm text-muted-foreground">
              Tente alterar os filtros ou termo de pesquisa
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
