"use client"

import { useState } from "react"
import Link from "next/link"
import { Car, ChevronRight, Link2, Plus, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/lib/i18n"
import type { ShopVehicle } from "@/lib/shops/business-queries"
import { SectionEmpty } from "./section-empty"
import { VehicleDialog } from "./vehicle-dialog"

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

export function VehiclesManager({ shopId, vehicles }: { shopId: string; vehicles: ShopVehicle[] }) {
  const { t, formatNumber } = useI18n()
  const [creating, setCreating] = useState(false)
  const [ownership, setOwnership] = useState<"all" | ShopVehicle["ownership"]>("all")
  const [query, setQuery] = useState("")

  const words = plain(query).split(/\s+/)
  const list = vehicles.filter((vehicle) => {
    if (ownership !== "all" && vehicle.ownership !== ownership) return false
    const text = plain([vehicle.make, vehicle.model, vehicle.year, vehicle.plate, vehicle.customerName].join(" "))
    return words.every((word) => text.includes(word))
  })

  const newVehicle = (
    <Button onClick={() => setCreating(true)}>
      <Plus />
      {t("Novo veículo")}
    </Button>
  )

  return (
    <>
      {vehicles.length === 0 ? (
        <SectionEmpty
          icon={Car}
          title={t("Nenhum veículo")}
          description={t("Cadastre os carros da empresa ou os que clientes deixam para serviço. Se o cliente usa o app, ele acompanha pela conta dele.")}
        >
          {newVehicle}
        </SectionEmpty>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                className="ps-9"
                aria-label={t("Buscar veículo")}
                placeholder={t("Modelo, placa ou cliente")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label={t("De quem é o veículo")}
              value={ownership}
              onValueChange={(value) => value && setOwnership(value as typeof ownership)}
            >
              <ToggleGroupItem value="all" className="px-4">
                {t("Todos")}
              </ToggleGroupItem>
              <ToggleGroupItem value="customer" className="px-4">
                {t("De clientes")}
              </ToggleGroupItem>
              <ToggleGroupItem value="shop" className="px-4">
                {t("Da empresa")}
              </ToggleGroupItem>
            </ToggleGroup>
            {newVehicle}
          </div>
          {list.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">{t("Nenhum veículo encontrado.")}</p>
          )}
          {list.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {list.map((vehicle) => (
                <li key={vehicle.id}>
                  <Link
                    href={`/minha-loja/${shopId}/veiculos/${vehicle.id}`}
                    className="flex items-center gap-4 p-4 transition-colors hover:bg-secondary/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium text-foreground">
                        {vehicle.make} {vehicle.model} {vehicle.year}
                      </span>
                      <span className="block break-words text-sm text-muted-foreground">
                        {[
                          vehicle.plate,
                          vehicle.mileage !== null && `${formatNumber(vehicle.mileage)} km`,
                          vehicle.customerName,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </span>
                    {vehicle.customerUserId && (
                      <Badge variant="outline">
                        <Link2 />
                        {t("Ligado à conta")}
                      </Badge>
                    )}
                    {vehicle.ownership === "shop" && <Badge variant="secondary">{t("Da empresa")}</Badge>}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {creating && <VehicleDialog shopId={shopId} vehicle={null} onClose={() => setCreating(false)} />}
    </>
  )
}
