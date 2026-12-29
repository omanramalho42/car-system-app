export type QuoteStatus = "requested" | "sent" | "approved" | "declined" | "cancelled"

export interface QuoteItemContent {
  kind: "service" | "part"
  serviceType: string | null
  name: string
  description: string
  brand: string | null
  partCode: string | null
  quantity: number
  unitPriceCents: number | null
  suppliedBy: "shop" | "customer"
}

/** O que a oficina escreve no orçamento e o que um modelo guarda. */
export interface QuoteContent {
  title: string
  plan: string
  executionDays: number | null
  warrantyDays: number | null
  items: QuoteItemContent[]
}
