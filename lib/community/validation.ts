import { z } from "zod"
import { msg } from "@/lib/i18n/translator"
import { isTopic, reportReasons, topicNeedsVehicle } from "./topics"

export const MAX_TITLE = 120
export const MAX_BODY = 5000
export const MAX_COMMENT = 2000

const optionalText = z
  .string()
  .trim()
  .max(60, msg("Texto longo demais."))
  .transform((value) => value || null)

export const postSchema = z
  .object({
    topic: z.string().refine(isTopic, msg("Escolha o assunto.")),
    title: z.string().trim().min(5, msg("Escreva um título com pelo menos 5 letras.")).max(MAX_TITLE, msg("Texto longo demais.")),
    body: z.string().trim().min(20, msg("Conte um pouco mais, com pelo menos 20 letras.")).max(MAX_BODY, msg("Texto longo demais.")),
    makeName: optionalText,
    modelName: optionalText,
    year: z
      .number({ message: msg("Confira o ano.") })
      .int(msg("Confira o ano."))
      .min(1900, msg("Confira o ano."))
      .refine((year) => year <= new Date().getFullYear() + 2, msg("Confira o ano."))
      .nullable(),
    mileageKm: z
      .number({ message: msg("Confira a quilometragem.") })
      .int(msg("Confira a quilometragem."))
      .min(0, msg("Confira a quilometragem."))
      .max(2_000_000, msg("Confira a quilometragem."))
      .nullable(),
    shopId: z.string().uuid().nullable(),
  })
  .superRefine((post, ctx) => {
    const hasVehicle = Boolean(post.makeName || post.modelName || post.year || post.mileageKm !== null)
    if (!topicNeedsVehicle(post.topic) && !hasVehicle) return
    if (!post.makeName) ctx.addIssue({ code: "custom", path: ["makeName"], message: msg("Informe a marca.") })
    if (!post.modelName) ctx.addIssue({ code: "custom", path: ["modelName"], message: msg("Informe o modelo.") })
  })
  .transform((post) => ({ ...post, shopId: post.topic === "oficina" ? post.shopId : null }))

export type PostInput = z.input<typeof postSchema>

export const commentSchema = z.string().trim().min(2, msg("Escreva um comentário.")).max(MAX_COMMENT, msg("Texto longo demais."))

export const reportSchema = z.object({
  target: z.enum(["post", "comment", "review"]),
  targetId: z.string().uuid(),
  reason: z.string().refine((id) => reportReasons.some((reason) => reason.id === id)),
})

export type ReportInput = z.infer<typeof reportSchema>
