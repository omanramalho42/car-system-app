import { z } from "zod"
import { msg } from "@/lib/i18n/translator"
import { catalogKind, measurementItem, mediaKind, priceType, taskStatus, vehicleOwnership } from "@/lib/db/schema"
import { isServiceType, isSpecialty } from "./specialties"
import { accents, backgrounds, layouts, type ShopTheme } from "./theme"

const required = (message: string, max = 120) => z.string().trim().min(1, message).max(max, `Use até ${max} caracteres.`)
const digits = (value: string) => value.replace(/\D/g, "")
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, msg("Horário inválido."))
const phone = z.string().transform(digits).pipe(z.string().regex(/^\d{10,11}$/, msg("Informe o DDD e o número.")))

export const specialtiesSchema = z
  .array(z.string().refine(isSpecialty))
  .min(1, msg("Escolha pelo menos uma especialidade."))
  .transform((ids) => [...new Set(ids)])

export const shopSchema = z.object({
  name: required(msg("Informe o nome da loja."), 80),
  description: z.string().trim().max(1000, msg("Use até 1000 caracteres.")),
  phone,
  whatsapp: z.union([z.literal("").transform(() => null), phone]),
  zip: z.string().transform(digits).pipe(z.string().length(8, msg("O CEP tem 8 números."))),
  street: required(msg("Informe a rua.")),
  number: required(msg("Informe o número."), 20),
  complement: z
    .string()
    .trim()
    .max(120, msg("Use até 120 caracteres."))
    .transform((v) => v || null),
  district: required(msg("Informe o bairro.")),
  city: required(msg("Informe a cidade.")),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, msg("Use a sigla, como SP.")),
  // Caixa que cobre o Brasil: um marcador fora dela é erro de posição.
  lat: z.number({ message: msg("Marque a loja no mapa.") }).min(-34, msg("Marque um ponto no Brasil.")).max(6, msg("Marque um ponto no Brasil.")),
  lng: z.number({ message: msg("Marque a loja no mapa.") }).min(-74, msg("Marque um ponto no Brasil.")).max(-28, msg("Marque um ponto no Brasil.")),
  openingHours: z
    .array(
      z
        .object({ open: time, close: time })
        .refine((day) => day.open < day.close, msg("O fechamento deve ser depois da abertura."))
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
    specialty: z.string().refine(isSpecialty, msg("Escolha a especialidade.")),
    serviceType: z.string().nullable(),
    name: required(msg("Informe o nome.")),
    description: required(msg("Descreva o que está incluído."), 1000),
    priceType: z.enum(priceType.enumValues),
    priceCents: z.number().int().positive(msg("Informe um valor.")).max(100_000_000, msg("Valor alto demais.")).nullable(),
    priceVaries: z.boolean(),
    durationMinutes: z.number().int().positive().max(60 * 24 * 60).nullable(),
    warrantyDays: z.number().int().positive().max(3650).nullable(),
    media: z
      .array(z.object({ kind: z.enum(mediaKind.enumValues), url: z.string().max(500) }))
      .refine((m) => m.filter((x) => x.kind === "image").length <= MAX_IMAGES, `Envie até ${MAX_IMAGES} fotos.`)
      .refine((m) => m.filter((x) => x.kind === "video").length <= MAX_VIDEOS, msg("Envie só um vídeo.")),
  })
  .superRefine((item, ctx) => {
    if (item.priceType !== "quote" && item.priceCents === null) {
      ctx.addIssue({ code: "custom", path: ["priceCents"], message: msg("Informe um valor.") })
    }
    if (item.serviceType && !isServiceType(item.specialty, item.serviceType)) {
      ctx.addIssue({ code: "custom", path: ["serviceType"], message: msg("Escolha um serviço desta especialidade.") })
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

const keys = <T extends object>(object: T) => Object.keys(object) as [keyof T & string, ...(keyof T & string)[]]
const imageUrl = z.string().max(500).nullable()

export const themeSchema: z.ZodType<ShopTheme> = z.object({
  accent: z.enum(keys(accents)),
  layout: z.enum(keys(layouts)),
  background: z.enum(keys(backgrounds)),
  logoUrl: imageUrl,
  coverUrl: imageUrl,
  backgroundUrl: imageUrl,
})

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .transform((value) => value || null)
const isoDate = z.string().date(msg("Informe uma data."))
const optionalDate = z.union([z.literal("").transform(() => null), isoDate])
const percent = z.number({ message: msg("Informe de 0 a 100.") }).int().min(0, msg("Informe de 0 a 100.")).max(100, msg("Informe de 0 a 100."))

export const shopVehicleSchema = z
  .object({
    ownership: z.enum(vehicleOwnership.enumValues),
    make: required(msg("Informe a marca."), 60),
    model: required(msg("Informe o modelo."), 80),
    year: z
      .number({ message: msg("Informe o ano.") })
      .int()
      .min(1900, msg("Confira o ano."))
      .max(new Date().getFullYear() + 2, msg("Confira o ano.")),
    // Placa antiga (ABC1234) ou Mercosul (ABC1D23).
    plate: z
      .string()
      .toUpperCase()
      .transform((value) => value.replace(/[^A-Z0-9]/g, "") || null)
      .refine((value) => value === null || /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(value), msg("Confira a placa.")),
    mileage: z.number().int().min(0, msg("Confira a quilometragem.")).max(5_000_000, msg("Confira a quilometragem.")).nullable(),
    notes: z.string().trim().max(2000, msg("Use até 2000 caracteres.")),
    customerName: optionalText(120),
    customerPhone: z.union([z.literal("").transform(() => null), phone]),
  })
  .superRefine((vehicle, ctx) => {
    if (vehicle.ownership === "customer" && !vehicle.customerName) {
      ctx.addIssue({ code: "custom", path: ["customerName"], message: msg("Informe o nome do cliente.") })
    }
  })
  .transform((vehicle) =>
    vehicle.ownership === "customer" ? vehicle : { ...vehicle, customerName: null, customerPhone: null }
  )

export type ShopVehicleInput = z.input<typeof shopVehicleSchema>

export const measurementSchema = z.object({
  item: z.enum(measurementItem.enumValues),
  percent,
  measuredOn: isoDate,
})

export type MeasurementInput = z.input<typeof measurementSchema>

export const taskSchema = z.object({
  title: required(msg("Descreva a tarefa."), 120),
  description: z.string().trim().max(2000, msg("Use até 2000 caracteres.")),
  assigneeId: z.string().nullable(),
  vehicleId: z.string().uuid().nullable(),
  dueOn: optionalDate,
})

export type TaskInput = z.input<typeof taskSchema>
export const taskStatusSchema = z.enum(taskStatus.enumValues)

export const equipmentSchema = z.object({
  name: required(msg("Informe o nome."), 80),
  brand: optionalText(80),
  serial: optionalText(80),
  nextMaintenanceOn: optionalDate,
})

export type EquipmentInput = z.input<typeof equipmentSchema>

export const equipmentLogSchema = z
  .object({
    health: percent.nullable(),
    note: z.string().trim().max(1000, msg("Use até 1000 caracteres.")),
  })
  .refine((log) => log.health !== null || log.note, { path: ["note"], message: msg("Informe a saúde ou uma observação.") })

export type EquipmentLogInput = z.input<typeof equipmentLogSchema>

export type FieldErrors = Record<string, string>

export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message
  return errors
}
