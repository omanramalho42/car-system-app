"use client"

import { ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import type { CatalogDetails } from "@/lib/catalog"
import { formatKm, getMileageReminders } from "@/lib/mileage"
import { getVehicleInsights, type InsightOrigin, type VehicleInsight } from "@/lib/vehicle-insights"
import type { PersonalVehicle } from "@/lib/vehicle-store"
import { MileageReminders } from "./mileage-reminders"
import { OdometerForm } from "./odometer-form"
import { VersionSelect } from "./version-select"

const originLabels: Record<InsightOrigin, string> = {
  fabricante: "Dado da montadora",
  recall: "Recall",
  imprensa: "Imprensa especializada",
  donos: "Relato de donos",
}

const formatPrice = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })

interface Props {
  makeName: string
  modelName: string
  year: number
  vehicle: PersonalVehicle | null
  catalog: { details: CatalogDetails | null; loading: boolean; failed: boolean }
  version?: string
  onVersionChange: (version: string | undefined) => void
}

/** Tudo o que se sabe do modelo: versao, preco, problemas conhecidos, pecas dificeis e revisoes. */
export function ModelSheet({ makeName, modelName, year, vehicle, catalog, version, onVersionChange }: Props) {
  const insights = getVehicleInsights({ makeName, modelName, year, version })
  const problems = insights.filter((i) => i.kind === "problem")
  const rareParts = insights.filter((i) => i.kind === "rare-part")
  const maintenance = insights.filter((i) => i.kind === "maintenance")

  return (
    <div className="flex flex-col gap-4">
      <VersionSection catalog={catalog} version={version} onVersionChange={onVersionChange} />

      {insights.length === 0 ? (
        <Section title="Problemas e revisões">
          <p className="text-sm text-muted-foreground">
            Ainda não pesquisamos {makeName} {modelName} {year}. Isso não quer dizer que o carro não tenha problemas
            conhecidos. O manual traz o plano de revisões da montadora.
          </p>
        </Section>
      ) : (
        <>
          <Section title="Revisões por quilometragem">
            {maintenance.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum intervalo pesquisado para esta versão.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {vehicle && (
                  <>
                    <OdometerForm vehicle={vehicle} />
                    <MileageReminders vehicle={vehicle} reminders={getMileageReminders(vehicle)} />
                  </>
                )}
                <InsightList items={maintenance} />
              </div>
            )}
          </Section>
          <Section title="Problemas conhecidos">
            {problems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum problema pesquisado para esta versão. Pode haver outros que não estão aqui.
              </p>
            ) : (
              <InsightList items={problems} />
            )}
          </Section>
          {rareParts.length > 0 && (
            <Section title="Peças difíceis de achar">
              <InsightList items={rareParts} />
            </Section>
          )}
        </>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <h2 className="mb-3 font-bold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

function InsightList({ items }: { items: VehicleInsight[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
            <Badge variant={item.origin === "recall" ? "destructive" : "outline"}>{originLabels[item.origin]}</Badge>
          </div>
          {(item.appliesTo || item.everyKm || item.typicalKm) && (
            <p className="text-sm text-foreground">
              {[
                item.appliesTo,
                item.everyKm && `a cada ${formatKm(item.everyKm)}`,
                item.typicalKm && `relatos a partir de ${formatKm(item.typicalKm)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{item.description}</p>
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 py-1 text-sm text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {item.sourceName}
          </a>
        </li>
      ))}
    </ul>
  )
}

function VersionSection({ catalog, version, onVersionChange }: Pick<Props, "catalog" | "version" | "onVersionChange">) {
  const { details, loading, failed } = catalog
  if (!details) {
    return (
      <Section title="Versão e preço">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {loading
            ? "Carregando versões..."
            : failed
              ? "Não foi possível carregar as versões. Recarregue a página para tentar de novo."
              : "Este modelo e ano não estão na tabela FIPE."}
        </p>
      </Section>
    )
  }

  const selected = details.versions.find((v) => v.name === version)
  const prices = details.versions.flatMap((v) => (v.price === null ? [] : [v.price]))
  const specs = selected?.specs
  const rows: [string, string | undefined][] = selected
    ? [
        ["Preço médio", selected.price === null ? undefined : formatPrice(selected.price)],
        ["Motor", specs?.engine && `${specs.engine}${specs.turbo ? " turbo" : ""}`],
        ["Válvulas", specs?.valves?.toString()],
        ["Potência", specs?.power],
        ["Combustível", specs?.fuel],
        ["Câmbio", specs?.transmission],
        ["Tração", specs?.drive],
      ]
    : [
        [
          "Preço médio",
          prices.length === 0
            ? undefined
            : Math.min(...prices) === Math.max(...prices)
              ? formatPrice(prices[0])
              : `${formatPrice(Math.min(...prices))} a ${formatPrice(Math.max(...prices))}`,
        ],
        ["Versões", String(details.versions.length)],
      ]

  return (
    <Section title="Versão e preço">
      <div className="flex flex-col gap-4">
        <div className="flex max-w-xl flex-col gap-1.5">
          <Label htmlFor="vehicle-version" className="text-sm text-foreground">Qual é a versão?</Label>
          <VersionSelect id="vehicle-version" details={details} value={selected?.name} onChange={onVersionChange} />
          {!selected && (
            <p className="text-sm text-muted-foreground">
              Com a versão certa, a lista abaixo mostra só o que vale para o seu motor e câmbio.
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
        </dl>
        <p className="text-sm text-muted-foreground">Fonte: tabela FIPE, {details.reference}.</p>
      </div>
    </Section>
  )
}
