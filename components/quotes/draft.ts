import type { QuoteItemContent } from "@/lib/quotes/types"
import { parsePrice } from "@/lib/shops/format"

/** Linha em edição: números ficam como texto até salvar, para não brigar com quem está digitando. */
export interface DraftItem {
  key: string
  kind: "service" | "part"
  serviceType: string | null
  name: string
  description: string
  brand: string
  partCode: string
  quantity: string
  price: string
  suppliedBy: "shop" | "customer"
}

export const toPriceText = (cents: number) => (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })

export const toDraft = (item: QuoteItemContent): DraftItem => ({
  key: crypto.randomUUID(),
  kind: item.kind,
  serviceType: item.serviceType,
  name: item.name,
  description: item.description,
  brand: item.brand ?? "",
  partCode: item.partCode ?? "",
  quantity: String(item.quantity),
  price: item.unitPriceCents === null ? "" : toPriceText(item.unitPriceCents),
  suppliedBy: item.suppliedBy,
})

export const emptyDraft = (kind: DraftItem["kind"]) =>
  toDraft({
    kind,
    serviceType: null,
    name: "",
    description: "",
    brand: null,
    partCode: null,
    quantity: 1,
    unitPriceCents: null,
    suppliedBy: "shop",
  })

export const toWholeNumber = (value: string) => (value.trim() === "" ? null : Number(value))

export const fromDraft = ({ key: _key, price, quantity, ...item }: DraftItem): QuoteItemContent => ({
  ...item,
  quantity: Number(quantity),
  unitPriceCents: price.trim() === "" ? null : parsePrice(price),
})

/** Um preço ilegível não pode virar "sem preço" em silêncio. */
export const hasInvalidPrice = (item: DraftItem) => item.price.trim() !== "" && parsePrice(item.price) === null
