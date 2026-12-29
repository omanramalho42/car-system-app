"use client"

import { useState, type FormEvent } from "react"
import { Gauge } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDate, localToday } from "@/lib/dates"
import { estimateHealth, healthItems } from "@/lib/health"
import { cn } from "@/lib/utils"
import { vehicleStore, type HealthItem, type PersonalVehicle } from "@/lib/vehicle-store"

const itemIds = Object.keys(healthItems) as HealthItem[]

export const healthItemOf = (part: string) => itemIds.find((id) => healthItems[id].part === part)

const formatLoss = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })

function HealthMeter({
  vehicle,
  item,
  onMeasure,
}: {
  vehicle: PersonalVehicle
  item: HealthItem
  onMeasure: () => void
}) {
  const { label } = healthItems[item]
  const health = estimateHealth(vehicle.healthReadings, item)
  const percent = health?.percent ?? 0
  const tone = percent <= 20 ? "bg-destructive" : percent <= 50 ? "bg-accent" : "bg-primary"

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-7 items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground">{label}</h3>
        <p className="text-xl font-bold tabular-nums text-foreground">{health ? `${percent}%` : ""}</p>
      </div>
      <div
        role="meter"
        aria-label={`Saúde: ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={health ? `${percent}%, valor estimado` : "Sem medição"}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"
      >
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 flex-1 text-xs leading-relaxed text-muted-foreground">
        {health ? (
          <>
            {[`Medido: ${health.measured.percent}% em ${formatDate(health.measured.date)}`, health.measured.workshop]
              .filter(Boolean)
              .join(", ")}
            <br />
            {health.observed
              ? `Cai ${formatLoss(health.monthlyLoss)}% ao mês, no ritmo deste carro`
              : `Cai ${formatLoss(health.monthlyLoss)}% ao mês, pela vida útil típica`}
          </>
        ) : (
          "Ainda sem medição"
        )}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3 self-start"
        aria-label={`Registrar medição: ${label}`}
        onClick={onMeasure}
      >
        <Gauge className="h-4 w-4" />
        {health ? "Atualizar" : "Informar"}
      </Button>
    </div>
  )
}

/** Saúde dos itens de desgaste. Com `only`, mostra só o item daquela peça. */
export function VehicleHealth({ vehicle, only }: { vehicle: PersonalVehicle; only?: HealthItem }) {
  const [measuring, setMeasuring] = useState<HealthItem | null>(null)
  const dialog = measuring && <HealthDialog vehicle={vehicle} item={measuring} onClose={() => setMeasuring(null)} />

  if (only) {
    return (
      <>
        <HealthMeter vehicle={vehicle} item={only} onMeasure={() => setMeasuring(only)} />
        {dialog}
      </>
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="font-bold text-foreground">Saúde do veículo</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        O valor vem da última medição na oficina e cai por estimativa até a próxima.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {itemIds.map((item) => (
          <HealthMeter key={item} vehicle={vehicle} item={item} onMeasure={() => setMeasuring(item)} />
        ))}
      </div>
      {dialog}
    </section>
  )
}

function HealthDialog({ vehicle, item, onClose }: { vehicle: PersonalVehicle; item: HealthItem; onClose: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    vehicleStore.addHealthReading(vehicle.makeId, vehicle.modelId, vehicle.year, {
      item,
      percent: Number(form.get("percent")),
      date: String(form.get("date")),
      workshop: String(form.get("workshop") ?? "").trim() || undefined,
    })
    toast.success("Medição registrada!")
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>Medição: {healthItems[item].label}</DialogTitle>
          <DialogDescription>
            Informe o valor que a oficina mediu, de 0 a 100. Se o item foi trocado, comece de novo com 100.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="health-percent">Saúde (%)</Label>
            <Input
              id="health-percent"
              name="percent"
              type="number"
              min="0"
              max="100"
              step="1"
              inputMode="numeric"
              required
              autoFocus
              className="bg-input"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="health-date">Data</Label>
            <Input
              id="health-date"
              name="date"
              type="date"
              required
              max={localToday()}
              defaultValue={localToday()}
              className="bg-input"
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor="health-workshop">Oficina</Label>
            <Input id="health-workshop" name="workshop" placeholder="Opcional" className="bg-input" />
          </div>
          <Button type="submit" className="col-span-2">
            Salvar medição
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
