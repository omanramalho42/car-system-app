import { msg } from "@/lib/i18n/translator"

export interface DayHours {
  open: string
  close: string
}

/** Sete posições, de domingo (0) a sábado (6). Nulo é fechado. */
export type OpeningHours = (DayHours | null)[]

export const weekdays = [msg("Domingo"), msg("Segunda"), msg("Terça"), msg("Quarta"), msg("Quinta"), msg("Sexta"), msg("Sábado")]

const businessDay: DayHours = { open: "08:00", close: "18:00" }

export const defaultOpeningHours: OpeningHours = [
  null,
  businessDay,
  businessDay,
  businessDay,
  businessDay,
  businessDay,
  { open: "08:00", close: "12:00" },
]
