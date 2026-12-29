"use client"

import { Trash2 } from "lucide-react"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useI18n } from "@/lib/i18n"
import type { ServiceType } from "@/lib/shops/specialties"
import { toPriceText, type DraftItem } from "./draft"
import { PartPrices } from "./part-prices"

const OTHER = "outro"

export function QuoteItemRow({
  shopId,
  item,
  types,
  error,
  onChange,
  onRemove,
}: {
  /** Nulo quando a pesquisa de preços está desligada. */
  shopId: string | null
  item: DraftItem
  types: ServiceType[]
  error: (field: string) => string | undefined
  onChange: (values: Partial<DraftItem>) => void
  onRemove: () => void
}) {
  const { t } = useI18n()
  const isPart = item.kind === "part"

  return (
    <li className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-6">
      <FormField
        label={isPart ? t("Peça") : t("Serviço")}
        error={error("name")}
        className={isPart ? "col-span-2 sm:col-span-6" : "col-span-2 sm:col-span-3"}
      >
        {(field) => <Input {...field} maxLength={120} value={item.name} onChange={(e) => onChange({ name: e.target.value })} />}
      </FormField>
      {isPart ? (
        <>
          <FormField label={t("Marca da peça")} error={error("brand")} className="sm:col-span-2">
            {(field) => <Input {...field} maxLength={60} value={item.brand} onChange={(e) => onChange({ brand: e.target.value })} />}
          </FormField>
          <FormField label={t("Código da peça")} error={error("partCode")} className="sm:col-span-2">
            {(field) => <Input {...field} maxLength={60} value={item.partCode} onChange={(e) => onChange({ partCode: e.target.value })} />}
          </FormField>
          <FormField label={t("Quem compra")} className="col-span-2">
            {(field) => (
              <Select value={item.suppliedBy} onValueChange={(value) => onChange({ suppliedBy: value as DraftItem["suppliedBy"] })}>
                <SelectTrigger id={field.id} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="shop">{t("A oficina")}</SelectItem>
                  <SelectItem value="customer">{t("O cliente")}</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
        </>
      ) : (
        <FormField label={t("Tipo")} className="col-span-2 sm:col-span-3">
          {(field) => (
            <Select
              value={item.serviceType ?? OTHER}
              onValueChange={(id) => {
                const label = types.find((type) => type.id === id)?.label
                // Só preenche o nome se a oficina ainda não escreveu um próprio.
                const untouched = !item.name || types.some((type) => type.label === item.name)
                onChange({ serviceType: id === OTHER ? null : id, ...(untouched && label && { name: label }) })
              }}
            >
              <SelectTrigger id={field.id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={OTHER}>{t("Outro serviço")}</SelectItem>
                {types.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      )}
      <FormField label={t("Quantidade")} error={error("quantity")} className="sm:col-span-1">
        {(field) => (
          <Input {...field} type="number" inputMode="numeric" min={1} value={item.quantity} onChange={(e) => onChange({ quantity: e.target.value })} />
        )}
      </FormField>
      <FormField
        label={item.suppliedBy === "customer" ? t("Valor estimado (opcional)") : t("Valor de cada (R$)")}
        error={error("unitPriceCents")}
        className="sm:col-span-2"
      >
        {(field) => <Input {...field} inputMode="decimal" placeholder="150,00" value={item.price} onChange={(e) => onChange({ price: e.target.value })} />}
      </FormField>
      <div className="col-span-2 flex items-end gap-2 sm:col-span-3">
        <FormField label={t("Detalhes (opcional)")} error={error("description")} className="flex-1">
          {(field) => (
            <Input {...field} maxLength={500} value={item.description} onChange={(e) => onChange({ description: e.target.value })} />
          )}
        </FormField>
        <Button type="button" variant="ghost" size="icon" aria-label={t("Remover {name}", { name: item.name })} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
      {isPart && shopId && (
        <PartPrices shopId={shopId} item={item} onUse={(cents) => onChange({ price: toPriceText(cents) })} />
      )}
    </li>
  )
}
