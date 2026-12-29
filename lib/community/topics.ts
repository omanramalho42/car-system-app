import { CarFront, CircleHelp, Lightbulb, Store, TriangleAlert, type LucideIcon } from "lucide-react"
import { msg } from "@/lib/i18n/translator"

export interface Topic {
  /** Gravado no banco e usado no endereço da página: não mude um id existente. */
  id: string
  label: string
  hint: string
  icon: LucideIcon
}

export const topics: Topic[] = [
  { id: "problema", label: msg("Problema"), hint: msg("O que quebrou, com quantos km e quanto custou resolver."), icon: TriangleAlert },
  { id: "experiencia", label: msg("Experiência"), hint: msg("Como é conviver com o carro: consumo, conforto, manutenção."), icon: CarFront },
  { id: "dica", label: msg("Dica"), hint: msg("Algo que funcionou e pode ajudar outra pessoa."), icon: Lightbulb },
  { id: "oficina", label: msg("Oficina"), hint: msg("Como foi o atendimento, o prazo e o resultado."), icon: Store },
  { id: "pergunta", label: msg("Pergunta"), hint: msg("Descreva a dúvida e o que você já tentou."), icon: CircleHelp },
]

const byId = new Map(topics.map((topic) => [topic.id, topic]))

export const isTopic = (id: string) => byId.has(id)
export const topicOf = (id: string) => byId.get(id) ?? topics[1]

/** Sem o carro, um relato desses não ajuda quem tem o mesmo modelo. */
export const topicNeedsVehicle = (id: string) => id === "problema" || id === "experiencia"

export const reactionLabel = (topic: string) =>
  topic === "problema" ? msg("Aconteceu comigo também") : msg("Útil")

export const reportReasons = [
  { id: "ofensa", label: msg("Ofensa ou ameaça") },
  { id: "falso", label: msg("Informação falsa") },
  { id: "propaganda", label: msg("Propaganda ou golpe") },
  { id: "dados", label: msg("Expõe dados pessoais") },
  { id: "outro", label: msg("Outro motivo") },
]
