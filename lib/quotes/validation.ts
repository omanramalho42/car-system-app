import { z } from "zod"
import { msg } from "@/lib/i18n/translator"
import { serviceTypes } from "@/lib/shops/specialties"
import type { QuoteContent } from "./types"

const TOO_LONG = msg("Texto longo demais.")
const REQUIRED = msg("Preencha este campo.")
const INVALID_NUMBER = msg("Número inválido.")

const required = (max: number) => z.string().trim().min(1, REQUIRED).max(max, TOO_LONG)
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, TOO_LONG)
    .nullable()
    .transform((value) => value || null)
const wholeNumber = (max: number, min = 1) =>
  z.number({ message: INVALID_NUMBER }).int(INVALID_NUMBER).min(min, INVALID_NUMBER).max(max, INVALID_NUMBER)

export const quoteRequestSchema = z.object({
  vehicleMake: required(60),
  vehicleModel: required(80),
  vehicleYear: z
    .number({ message: msg("Informe o ano.") })
    .int()
    .min(1900, msg("Confira o ano."))
    .refine((year) => year <= new Date().getFullYear() + 1, msg("Confira o ano.")),
  vehiclePlate: z
    .string()
    .transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "") || null)
    // Aceita a placa antiga (ABC1234) e a Mercosul (ABC1D23).
    .refine((plate) => plate === null || /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(plate), msg("Confira a placa.")),
  vehicleMileage: wholeNumber(5_000_000, 0).nullable(),
  customerPhone: z
    .string()
    .transform((value) => value.replace(/\D/g, "") || null)
    .refine((phone) => phone === null || /^\d{10,11}$/.test(phone), msg("Informe o DDD e o número.")),
  problem: z.string().trim().min(10, msg("Conte um pouco mais, com pelo menos 10 caracteres.")).max(2000, TOO_LONG),
})

export type QuoteRequestInput = z.input<typeof quoteRequestSchema>

const knownServices = new Set(Object.values(serviceTypes).flatMap((types) => types.map((type) => type.id)))

const itemSchema = z
  .object({
    kind: z.enum(["service", "part"]),
    serviceType: z
      .string()
      .refine((id) => knownServices.has(id))
      .nullable(),
    name: required(120),
    description: z.string().trim().max(500, TOO_LONG),
    brand: optional(60),
    partCode: optional(60),
    quantity: wholeNumber(999),
    unitPriceCents: wholeNumber(100_000_000, 0).nullable(),
    suppliedBy: z.enum(["shop", "customer"]),
  })
  .transform((item) =>
    item.kind === "service"
      ? { ...item, brand: null, partCode: null, suppliedBy: "shop" as const }
      : { ...item, serviceType: null }
  )

/** Serve para rascunhos e modelos, em que ainda pode faltar preço. */
export const quoteContentSchema = z.object({
  title: z.string().trim().max(120, TOO_LONG),
  plan: z.string().trim().max(3000, TOO_LONG),
  executionDays: wholeNumber(365).nullable(),
  warrantyDays: wholeNumber(3650).nullable(),
  items: z.array(itemSchema).max(60, msg("Use até 60 itens.")),
}) satisfies z.ZodType<QuoteContent, z.ZodTypeDef, unknown>

export const validUntilSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, msg("Informe até quando vale."))
  .refine((day) => !Number.isNaN(Date.parse(day)), msg("Informe até quando vale."))

/** O que ainda falta para o orçamento poder ir ao cliente. */
export function sendErrors(content: QuoteContent, validUntil: string, today: string) {
  const errors: Record<string, string> = {}
  if (!content.title) errors.title = msg("Dê um título ao orçamento.")
  if (content.items.length === 0) errors.items = msg("Adicione pelo menos um serviço ou peça.")
  content.items.forEach((item, index) => {
    if (item.suppliedBy === "shop" && item.unitPriceCents === null) {
      errors[`items.${index}.unitPriceCents`] = msg("Informe o valor.")
    }
  })
  if (validUntil < today) errors.validUntil = msg("A validade já passou.")
  return errors
}

/** Erros por caminho ("items.2.name"), porque um orçamento tem várias linhas com os mesmos campos. */
export function pathErrors(error: z.ZodError) {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) errors[issue.path.join(".")] ??= issue.message
  return errors
}
