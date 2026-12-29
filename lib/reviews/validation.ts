import { z } from "zod"
import { msg } from "@/lib/i18n/translator"

export const MAX_REVIEW = 2000

export const reviewSchema = z.object({
  rating: z.number({ message: msg("Escolha de 1 a 5 estrelas.") }).int().min(1, msg("Escolha de 1 a 5 estrelas.")).max(5),
  body: z
    .string()
    .trim()
    .min(10, msg("Conte como foi, com pelo menos 10 letras."))
    .max(MAX_REVIEW, msg("Texto longo demais.")),
  priceAsAgreed: z.boolean().nullable(),
})

export type ReviewInput = z.infer<typeof reviewSchema>

export const replySchema = z.string().trim().max(MAX_REVIEW, msg("Texto longo demais."))
