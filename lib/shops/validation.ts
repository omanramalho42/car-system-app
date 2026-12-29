import { z } from "zod"
import { catalogKind, mediaKind, priceType } from "@/lib/db/schema"
import { isServiceType, isSpecialty } from "./specialties"

const required = (message: string, max = 120) => z.string().trim().min(1, message).max(max, `Use até ${max} caracteres.`)
const digits = (value: string) => value.replace(/\D/g, "")
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido.")
const phone = z.string().transform(digits).pipe(z.string().regex(/^\d{10,11}$/, "Informe o DDD e o número."))

export const specialtiesSchema = z
  .array(z.string().refine(isSpecialty))
  .min(1, "Escolha pelo menos uma especialidade.")
  .transform((ids) => [...new Set(ids)])

export const shopSchema = z.object({
  name: required("Informe o nome da loja.", 80),
  description: z.string().trim().max(1000, "Use até 1000 caracteres."),
  phone,
  whatsapp: z.union([z.literal("").transform(() => null), phone]),
  zip: z.string().transform(digits).pipe(z.string().length(8, "O CEP tem 8 números.")),
  street: required("Informe a rua."),
  number: required("Informe o número.", 20),
  complement: z
    .string()
    .trim()
    .max(120, "Use até 120 caracteres.")
    .transform((v) => v || null),
  district: required("Informe o bairro."),
  city: required("Informe a cidade."),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a sigla, como SP."),
  // Caixa que cobre o Brasil: um marcador fora dela é erro de posição.
  lat: z.number({ message: "Marque a loja no mapa." }).min(-34, "Marque um ponto no Brasil.").max(6, "Marque um ponto no Brasil."),
  lng: z.number({ message: "Marque a loja no mapa." }).min(-74, "Marque um ponto no Brasil.").max(-28, "Marque um ponto no Brasil."),
  openingHours: z
    .array(
      z
        .object({ open: time, close: time })
        .refine((day) => day.open < day.close, "O fechamento deve ser depois da abertura.")
        .nullable()
    )
    .length(7),
  specialties: specialtiesSchema,
})

export type ShopInput = z.input<typeof shopSchema>

export const MAX_IMAGES = 8
export const MAX_VIDEOS = 1

export const catalogItemSchema = z
  .object({
    kind: z.enum(catalogKind.enumValues),
    specialty: z.string().refine(isSpecialty, "Escolha a especialidade."),
    serviceType: z.string().nullable(),
    name: required("Informe o nome."),
    description: required("Descreva o que está incluído.", 1000),
    priceType: z.enum(priceType.enumValues),
    priceCents: z.number().int().positive("Informe um valor.").max(100_000_000, "Valor alto demais.").nullable(),
    priceVaries: z.boolean(),
    durationMinutes: z.number().int().positive().max(60 * 24 * 60).nullable(),
    warrantyDays: z.number().int().positive().max(3650).nullable(),
    media: z
      .array(z.object({ kind: z.enum(mediaKind.enumValues), url: z.string().max(500) }))
      .refine((m) => m.filter((x) => x.kind === "image").length <= MAX_IMAGES, `Envie até ${MAX_IMAGES} fotos.`)
      .refine((m) => m.filter((x) => x.kind === "video").length <= MAX_VIDEOS, "Envie só um vídeo."),
  })
  .superRefine((item, ctx) => {
    if (item.priceType !== "quote" && item.priceCents === null) {
      ctx.addIssue({ code: "custom", path: ["priceCents"], message: "Informe um valor." })
    }
    if (item.serviceType && !isServiceType(item.specialty, item.serviceType)) {
      ctx.addIssue({ code: "custom", path: ["serviceType"], message: "Escolha um serviço desta especialidade." })
    }
  })
  .transform((item) => ({
    ...item,
    priceCents: item.priceType === "quote" ? null : item.priceCents,
    priceVaries: item.priceType !== "quote" && item.priceVaries,
    serviceType: item.kind === "service" ? item.serviceType : null,
    durationMinutes: item.kind === "service" ? item.durationMinutes : null,
  }))

export type CatalogItemInput = z.input<typeof catalogItemSchema>

export type FieldErrors = Record<string, string>

export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message
  return errors
}
