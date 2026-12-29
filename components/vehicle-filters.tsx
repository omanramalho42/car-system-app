"use client"

import { useState, useEffect } from "react"
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { fuelLabels, fuels } from "@/lib/catalog/specs"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useI18n } from "@/lib/i18n"

export interface FiltersState {
  search: string
  year: string
  fuel: string
  selectedMakes: string[]
}

const popularMakes = [
  "Fiat",
  "Volkswagen",
  "Chevrolet",
  "Hyundai",
  "Toyota",
  "Jeep",
  "Honda",
  "Renault",
  "Nissan",
  "Ford",
  "BYD",
  "Caoa Chery",
  "Mitsubishi",
  "Citroën",
  "Peugeot",
  "GWM",
  "RAM",
  "Kia",
  "BMW",
  "Mercedes-Benz",
  "Audi",
  "Volvo",
  "Land Rover",
]

const NEWEST_YEAR = new Date().getFullYear() + 1
const yearOptions = Array.from({ length: NEWEST_YEAR - 1984 }, (_, i) => String(NEWEST_YEAR - i))

interface VehicleFiltersProps {
  filters: FiltersState
  onFiltersChange: (filters: FiltersState) => void
  resultCount: number
}

function FilterContent({ filters, onFiltersChange, resultCount }: VehicleFiltersProps) {
  const { t } = useI18n()
  const [makesOpen, setMakesOpen] = useState(true)
  const [allMakes, setAllMakes] = useState<string[]>([])
  const [fuelOpen, setFuelOpen] = useState(true)
  const [yearOpen, setYearOpen] = useState(true)

  useEffect(() => {
    fetch("/api/vehicles/makes")
      .then((res) => (res.ok ? res.json() : []))
      .then((makes: { name: string }[]) => setAllMakes(makes.map((m) => m.name)))
      .catch(() => {})
  }, [])

  const makeOptions = [...popularMakes, ...allMakes.filter((make) => !popularMakes.includes(make))]

  const activeFilterCount =
    (filters.year ? 1 : 0) +
    (filters.fuel ? 1 : 0) +
    filters.selectedMakes.length

  const clearAll = () => {
    onFiltersChange({ search: "", year: "", fuel: "", selectedMakes: [] })
  }

  const toggleMake = (make: string) => {
    const selected = filters.selectedMakes.includes(make)
      ? filters.selectedMakes.filter((m) => m !== make)
      : [...filters.selectedMakes, make]
    onFiltersChange({ ...filters, selectedMakes: selected })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-foreground" />
          <h2 className="text-lg font-bold text-foreground">{t("Filtros")}</h2>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="bg-primary text-primary-foreground">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="gap-1 text-xs text-muted-foreground">
            <RotateCcw className="h-3 w-3" />
            {t("Limpar")}
          </Button>
        )}
      </div>

      <Collapsible open={yearOpen} onOpenChange={setYearOpen}>
        <CollapsibleTrigger className="flex w-full items-center justify-between py-1">
          <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Ano do Modelo")}
          </span>
          {yearOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <Select
            value={filters.year}
            onValueChange={(value) =>
              onFiltersChange({ ...filters, year: value === "all" ? "" : value })
            }
          >
            <SelectTrigger className="bg-input text-foreground">
              <SelectValue placeholder={t("Todos os anos")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("Todos os anos")}</SelectItem>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible open={fuelOpen} onOpenChange={setFuelOpen}>
        <CollapsibleTrigger className="flex w-full items-center justify-between py-1">
          <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Combustível")}
          </span>
          {fuelOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <Select
            value={filters.fuel}
            onValueChange={(value) =>
              onFiltersChange({ ...filters, fuel: value === "all" ? "" : value })
            }
          >
            <SelectTrigger className="bg-input text-foreground">
              <SelectValue placeholder={t("Todos os combustíveis")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("Todos os combustíveis")}</SelectItem>
              {fuels.map((fuel) => (
                <SelectItem key={fuel} value={fuel}>
                  {t(fuelLabels[fuel])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible open={makesOpen} onOpenChange={setMakesOpen}>
        <CollapsibleTrigger className="flex w-full items-center justify-between py-1">
          <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Fabricante")}
          </span>
          {makesOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <ScrollArea className="h-64">
            <div className="flex flex-col gap-2">
              {makeOptions.map((make) => (
                <div key={make} className="flex items-center gap-2">
                  <Checkbox
                    id={`make-${make}`}
                    checked={filters.selectedMakes.includes(make)}
                    onCheckedChange={() => toggleMake(make)}
                  />
                  <Label
                    htmlFor={`make-${make}`}
                    className="cursor-pointer text-sm text-foreground"
                  >
                    {make}
                  </Label>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CollapsibleContent>
      </Collapsible>

      <div className="rounded-lg bg-secondary p-3 text-center">
        <p className="text-sm text-muted-foreground">
          {t("{count} modelos encontrados", { count: resultCount })}
        </p>
      </div>
    </div>
  )
}

export function VehicleFilters({ filters, onFiltersChange, resultCount }: VehicleFiltersProps) {
  const { t, dir } = useI18n()
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">
        <div className="sticky top-20 rounded-xl border border-border bg-card p-5">
          <FilterContent
            filters={filters}
            onFiltersChange={onFiltersChange}
            resultCount={resultCount}
          />
        </div>
      </aside>

      {/* Mobile filter sheet */}
      <div className="lg:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              {t("Filtros")}
              {(filters.year || filters.fuel || filters.selectedMakes.length > 0) && (
                <Badge variant="secondary" className="bg-primary text-primary-foreground">
                  {(filters.year ? 1 : 0) +
                    (filters.fuel ? 1 : 0) +
                    filters.selectedMakes.length}
                </Badge>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side={dir === "rtl" ? "right" : "left"} className="w-80 bg-card p-5">
            <FilterContent
              filters={filters}
              onFiltersChange={onFiltersChange}
              resultCount={resultCount}
            />
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}

export function SearchBar({
  value,
  onChange,
}: {
  value: string
  onChange: (val: string) => void
}) {
  const { t } = useI18n()
  return (
    <div className="relative">
      <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        placeholder={t("Pesquisar fabricante ou modelo...")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-input ps-10 text-foreground placeholder:text-muted-foreground"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
