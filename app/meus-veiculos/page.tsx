"use client"

import Link from "next/link"
import { getActiveReminders } from "@/lib/mileage"
import { usePersonalVehicles, vehicleStore } from "@/lib/vehicle-store"
import {
  Car,
  Trash2,
  ExternalLink,
  Bell,
  Wrench,
  StickyNote,
  Camera,
  Plus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { VehicleImage } from "@/components/vehicle-image"
import { toast } from "sonner"

export default function MeusVeiculosPage() {
  const vehicles = usePersonalVehicles()

  const totalAlerts = vehicles.reduce(
    (acc, v) => acc + v.alerts.filter((a) => !a.completed).length + getActiveReminders(v).length,
    0
  )
  const totalMods = vehicles.reduce((acc, v) => acc + v.modifications.length, 0)
  const totalNotes = vehicles.reduce((acc, v) => acc + v.notes.length, 0)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">Meus Veiculos</h1>
        <p className="mt-2 text-muted-foreground">
          Gerencie seus veiculos pessoais, acompanhe manutencoes e personalizacoes
        </p>
      </div>

      {vehicles.length > 0 && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Car className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{vehicles.length}</p>
                <p className="text-xs text-muted-foreground">Veiculos</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
                <Bell className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{totalAlerts}</p>
                <p className="text-xs text-muted-foreground">Alertas Pendentes</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                <Wrench className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{totalMods}</p>
                <p className="text-xs text-muted-foreground">Modificacoes</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <StickyNote className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{totalNotes}</p>
                <p className="text-xs text-muted-foreground">Anotacoes</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {vehicles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-border bg-card py-24">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <Car className="h-10 w-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground">
              Nenhum veiculo adicionado
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Explore os veiculos disponiveis e adicione como seu veiculo pessoal para
              acompanhar manutencoes, modificacoes e muito mais.
            </p>
          </div>
          <Link href="/">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Explorar Veiculos
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {vehicles.map((vehicle) => {
            const key = `${vehicle.makeId}-${vehicle.modelId}-${vehicle.year}`
            const pendingAlerts =
              vehicle.alerts.filter((a) => !a.completed).length + getActiveReminders(vehicle).length
            return (
              <div
                key={key}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40"
              >
                <div className="relative aspect-[16/7] overflow-hidden bg-secondary">
                  <VehicleImage
                    makeName={vehicle.makeName}
                    modelName={vehicle.modelName}
                    year={vehicle.year}
                    size="large"
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                  <div className="absolute bottom-4 left-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {vehicle.makeName}
                    </p>
                    <h3 className="text-xl font-bold text-foreground">
                      {vehicle.modelName}
                    </h3>
                  </div>
                  <Badge className="absolute right-4 top-4 bg-primary text-primary-foreground">
                    {vehicle.year}
                  </Badge>
                </div>

                <div className="p-4">
                  <div className="mb-4 flex flex-wrap gap-2">
                    <Badge variant="outline" className="gap-1">
                      <Camera className="h-3 w-3" />
                      {vehicle.photos.length} fotos
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <StickyNote className="h-3 w-3" />
                      {vehicle.notes.length} notas
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <Wrench className="h-3 w-3" />
                      {vehicle.modifications.length} mods
                    </Badge>
                    {pendingAlerts > 0 && (
                      <Badge variant="destructive" className="gap-1">
                        <Bell className="h-3 w-3" />
                        {pendingAlerts} alertas
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/veiculos/${key}`} className="flex-1">
                      <Button variant="default" className="w-full gap-2">
                        <ExternalLink className="h-4 w-4" />
                        Gerenciar Veiculo
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        vehicleStore.removeVehicle(
                          vehicle.makeId,
                          vehicle.modelId,
                          vehicle.year
                        )
                        toast.success("Veiculo removido")
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
