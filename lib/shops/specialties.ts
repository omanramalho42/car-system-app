import {
  AudioLines,
  CarFront,
  CircleGauge,
  Disc3,
  Droplets,
  Flame,
  PaintRoller,
  RadioTower,
  Snowflake,
  SunDim,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { msg } from "@/lib/i18n/translator"

export interface Specialty {
  id: string
  label: string
  /** Exemplos exibidos no cadastro e também encontrados pela busca. */
  examples: string
  icon: LucideIcon
}

export const specialties: Specialty[] = [
  { id: "lava-jato", label: msg("Lava-jato e estética"), examples: msg("Lavagem, polimento, higienização, vitrificação"), icon: Droplets },
  { id: "alinhamento", label: msg("Alinhamento e balanceamento"), examples: msg("Alinhamento, balanceamento, cambagem"), icon: CircleGauge },
  { id: "mecanica", label: msg("Mecânica geral"), examples: msg("Revisão, troca de óleo, correia dentada, motor, câmbio"), icon: Wrench },
  { id: "suspensao-freios", label: msg("Suspensão e freios"), examples: msg("Amortecedor, coxim, barra estabilizadora, pastilhas, discos"), icon: CarFront },
  { id: "ignicao-injecao", label: msg("Ignição e injeção"), examples: msg("Limpeza de TBI, velas, bicos injetores, bobina"), icon: Flame },
  { id: "eletrica", label: msg("Elétrica"), examples: msg("Bateria, alternador, motor de partida, chicote, faróis"), icon: Zap },
  { id: "ar-condicionado", label: msg("Ar-condicionado"), examples: msg("Carga de gás, compressor, filtro de cabine, climatização"), icon: Snowflake },
  { id: "fume", label: msg("Fumê e películas"), examples: msg("Insulfilm, película de segurança, envelopamento"), icon: SunDim },
  { id: "funilaria", label: msg("Funilaria e pintura"), examples: msg("Martelinho de ouro, pintura, para-choque, batida"), icon: PaintRoller },
  { id: "pneus", label: msg("Pneus e rodas"), examples: msg("Pneus novos, remendo, rodízio, reforma de rodas"), icon: Disc3 },
  { id: "escapamento", label: msg("Escapamento"), examples: msg("Silencioso, catalisador, ponteira, solda"), icon: Wind },
  { id: "som", label: msg("Som e multimídia"), examples: msg("Central multimídia, alto-falante, câmera de ré, alarme"), icon: AudioLines },
  { id: "acessorios", label: msg("Acessórios"), examples: msg("Antena shark, tapetes, engate, rack, lâmpadas de LED"), icon: RadioTower },
]

export interface ServiceType {
  id: string
  label: string
}

/**
 * Tipos padronizados de serviço. O nome é livre para a loja, mas o tipo permite comparar o mesmo serviço
 * entre lojas. Os ids ficam gravados no banco: não mude um id existente.
 */
export const serviceTypes: Record<string, ServiceType[]> = {
  "lava-jato": [
    { id: "lavagem-simples", label: msg("Lavagem simples") },
    { id: "lavagem-completa", label: msg("Lavagem completa") },
    { id: "higienizacao-interna", label: msg("Higienização interna") },
    { id: "polimento", label: msg("Polimento") },
    { id: "vitrificacao", label: msg("Vitrificação") },
  ],
  "alinhamento": [
    { id: "alinhamento", label: msg("Alinhamento") },
    { id: "balanceamento", label: msg("Balanceamento") },
    { id: "cambagem", label: msg("Cambagem") },
  ],
  "mecanica": [
    { id: "troca-de-oleo-e-filtro", label: msg("Troca de óleo e filtro") },
    { id: "revisao-geral", label: msg("Revisão geral") },
    { id: "troca-de-correia-dentada", label: msg("Troca de correia dentada") },
    { id: "troca-de-embreagem", label: msg("Troca de embreagem") },
    { id: "reparo-de-motor", label: msg("Reparo de motor") },
    { id: "reparo-de-cambio", label: msg("Reparo de câmbio") },
  ],
  "suspensao-freios": [
    { id: "troca-de-pastilhas-de-freio", label: msg("Troca de pastilhas de freio") },
    { id: "troca-de-discos-de-freio", label: msg("Troca de discos de freio") },
    { id: "troca-de-amortecedores", label: msg("Troca de amortecedores") },
    { id: "troca-de-coxins", label: msg("Troca de coxins") },
    { id: "troca-de-barra-estabilizadora", label: msg("Troca de barra estabilizadora") },
    { id: "troca-de-bieletas-e-buchas", label: msg("Troca de bieletas e buchas") },
  ],
  "ignicao-injecao": [
    { id: "limpeza-de-tbi", label: msg("Limpeza de TBI") },
    { id: "troca-de-velas", label: msg("Troca de velas") },
    { id: "troca-de-bobina-de-ignicao", label: msg("Troca de bobina de ignição") },
    { id: "limpeza-de-bicos-injetores", label: msg("Limpeza de bicos injetores") },
    { id: "diagnostico-com-scanner", label: msg("Diagnóstico com scanner") },
  ],
  "eletrica": [
    { id: "troca-de-bateria", label: msg("Troca de bateria") },
    { id: "reparo-de-alternador", label: msg("Reparo de alternador") },
    { id: "reparo-de-motor-de-partida", label: msg("Reparo de motor de partida") },
    { id: "reparo-de-chicote-eletrico", label: msg("Reparo de chicote elétrico") },
    { id: "troca-de-lampadas-e-farois", label: msg("Troca de lâmpadas e faróis") },
  ],
  "ar-condicionado": [
    { id: "carga-de-gas", label: msg("Carga de gás") },
    { id: "troca-de-compressor", label: msg("Troca de compressor") },
    { id: "troca-de-filtro-de-cabine", label: msg("Troca de filtro de cabine") },
    { id: "higienizacao-do-ar-condicionado", label: msg("Higienização do ar-condicionado") },
  ],
  "fume": [
    { id: "aplicacao-de-insulfilm", label: msg("Aplicação de insulfilm") },
    { id: "aplicacao-de-pelicula-de-seguranca", label: msg("Aplicação de película de segurança") },
    { id: "envelopamento", label: msg("Envelopamento") },
  ],
  "funilaria": [
    { id: "martelinho-de-ouro", label: msg("Martelinho de ouro") },
    { id: "pintura-de-peca", label: msg("Pintura de peça") },
    { id: "pintura-completa", label: msg("Pintura completa") },
    { id: "reparo-de-para-choque", label: msg("Reparo de para-choque") },
    { id: "reparo-de-batida", label: msg("Reparo de batida") },
  ],
  "pneus": [
    { id: "troca-de-pneus", label: msg("Troca de pneus") },
    { id: "reparo-de-pneu", label: msg("Reparo de pneu") },
    { id: "rodizio-de-pneus", label: msg("Rodízio de pneus") },
    { id: "reforma-de-rodas", label: msg("Reforma de rodas") },
  ],
  "escapamento": [
    { id: "troca-de-silencioso", label: msg("Troca de silencioso") },
    { id: "troca-de-catalisador", label: msg("Troca de catalisador") },
    { id: "solda-de-escapamento", label: msg("Solda de escapamento") },
  ],
  "som": [
    { id: "instalacao-de-multimidia", label: msg("Instalação de multimídia") },
    { id: "instalacao-de-alto-falantes", label: msg("Instalação de alto-falantes") },
    { id: "instalacao-de-camera-de-re", label: msg("Instalação de câmera de ré") },
    { id: "instalacao-de-alarme", label: msg("Instalação de alarme") },
  ],
  "acessorios": [
    { id: "instalacao-de-antena-shark", label: msg("Instalação de antena shark") },
    { id: "instalacao-de-engate", label: msg("Instalação de engate") },
    { id: "instalacao-de-rack", label: msg("Instalação de rack") },
  ],
}

const byId = new Map(specialties.map((s) => [s.id, s]))

export const isSpecialty = (id: string) => byId.has(id)
export const specialtyLabel = (id: string) => byId.get(id)?.label ?? id

const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

export const isServiceType = (specialty: string, id: string) =>
  serviceTypes[specialty]?.some((service) => service.id === id) ?? false

/** Especialidade de um tipo de serviço padronizado. */
export const specialtyOfService = (id: string) =>
  Object.keys(serviceTypes).find((specialty) => isServiceType(specialty, id)) ?? null

/** Especialidades cujo nome ou exemplos contêm o texto: "vela" acha ignição mesmo sem item no catálogo. */
export function matchSpecialties(query: string) {
  const term = fold(query.trim())
  if (term.length < 3) return []
  return specialties.filter((s) => fold([s.label, s.examples, ...serviceTypes[s.id].map((t) => t.label)].join(" ")).includes(term)).map((s) => s.id)
}
