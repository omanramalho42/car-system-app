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

export interface Specialty {
  id: string
  label: string
  /** Exemplos exibidos no cadastro e também encontrados pela busca. */
  examples: string
  icon: LucideIcon
}

export const specialties: Specialty[] = [
  { id: "lava-jato", label: "Lava-jato e estética", examples: "Lavagem, polimento, higienização, vitrificação", icon: Droplets },
  { id: "alinhamento", label: "Alinhamento e balanceamento", examples: "Alinhamento, balanceamento, cambagem", icon: CircleGauge },
  { id: "mecanica", label: "Mecânica geral", examples: "Revisão, troca de óleo, correia dentada, motor, câmbio", icon: Wrench },
  { id: "suspensao-freios", label: "Suspensão e freios", examples: "Amortecedor, coxim, barra estabilizadora, pastilhas, discos", icon: CarFront },
  { id: "ignicao-injecao", label: "Ignição e injeção", examples: "Limpeza de TBI, velas, bicos injetores, bobina", icon: Flame },
  { id: "eletrica", label: "Elétrica", examples: "Bateria, alternador, motor de partida, chicote, faróis", icon: Zap },
  { id: "ar-condicionado", label: "Ar-condicionado", examples: "Carga de gás, compressor, filtro de cabine, climatização", icon: Snowflake },
  { id: "fume", label: "Fumê e películas", examples: "Insulfilm, película de segurança, envelopamento", icon: SunDim },
  { id: "funilaria", label: "Funilaria e pintura", examples: "Martelinho de ouro, pintura, para-choque, batida", icon: PaintRoller },
  { id: "pneus", label: "Pneus e rodas", examples: "Pneus novos, remendo, rodízio, reforma de rodas", icon: Disc3 },
  { id: "escapamento", label: "Escapamento", examples: "Silencioso, catalisador, ponteira, solda", icon: Wind },
  { id: "som", label: "Som e multimídia", examples: "Central multimídia, alto-falante, câmera de ré, alarme", icon: AudioLines },
  { id: "acessorios", label: "Acessórios", examples: "Antena shark, tapetes, engate, rack, lâmpadas de LED", icon: RadioTower },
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
    { id: "lavagem-simples", label: "Lavagem simples" },
    { id: "lavagem-completa", label: "Lavagem completa" },
    { id: "higienizacao-interna", label: "Higienização interna" },
    { id: "polimento", label: "Polimento" },
    { id: "vitrificacao", label: "Vitrificação" },
  ],
  "alinhamento": [
    { id: "alinhamento", label: "Alinhamento" },
    { id: "balanceamento", label: "Balanceamento" },
    { id: "cambagem", label: "Cambagem" },
  ],
  "mecanica": [
    { id: "troca-de-oleo-e-filtro", label: "Troca de óleo e filtro" },
    { id: "revisao-geral", label: "Revisão geral" },
    { id: "troca-de-correia-dentada", label: "Troca de correia dentada" },
    { id: "troca-de-embreagem", label: "Troca de embreagem" },
    { id: "reparo-de-motor", label: "Reparo de motor" },
    { id: "reparo-de-cambio", label: "Reparo de câmbio" },
  ],
  "suspensao-freios": [
    { id: "troca-de-pastilhas-de-freio", label: "Troca de pastilhas de freio" },
    { id: "troca-de-discos-de-freio", label: "Troca de discos de freio" },
    { id: "troca-de-amortecedores", label: "Troca de amortecedores" },
    { id: "troca-de-coxins", label: "Troca de coxins" },
    { id: "troca-de-barra-estabilizadora", label: "Troca de barra estabilizadora" },
    { id: "troca-de-bieletas-e-buchas", label: "Troca de bieletas e buchas" },
  ],
  "ignicao-injecao": [
    { id: "limpeza-de-tbi", label: "Limpeza de TBI" },
    { id: "troca-de-velas", label: "Troca de velas" },
    { id: "troca-de-bobina-de-ignicao", label: "Troca de bobina de ignição" },
    { id: "limpeza-de-bicos-injetores", label: "Limpeza de bicos injetores" },
    { id: "diagnostico-com-scanner", label: "Diagnóstico com scanner" },
  ],
  "eletrica": [
    { id: "troca-de-bateria", label: "Troca de bateria" },
    { id: "reparo-de-alternador", label: "Reparo de alternador" },
    { id: "reparo-de-motor-de-partida", label: "Reparo de motor de partida" },
    { id: "reparo-de-chicote-eletrico", label: "Reparo de chicote elétrico" },
    { id: "troca-de-lampadas-e-farois", label: "Troca de lâmpadas e faróis" },
  ],
  "ar-condicionado": [
    { id: "carga-de-gas", label: "Carga de gás" },
    { id: "troca-de-compressor", label: "Troca de compressor" },
    { id: "troca-de-filtro-de-cabine", label: "Troca de filtro de cabine" },
    { id: "higienizacao-do-ar-condicionado", label: "Higienização do ar-condicionado" },
  ],
  "fume": [
    { id: "aplicacao-de-insulfilm", label: "Aplicação de insulfilm" },
    { id: "aplicacao-de-pelicula-de-seguranca", label: "Aplicação de película de segurança" },
    { id: "envelopamento", label: "Envelopamento" },
  ],
  "funilaria": [
    { id: "martelinho-de-ouro", label: "Martelinho de ouro" },
    { id: "pintura-de-peca", label: "Pintura de peça" },
    { id: "pintura-completa", label: "Pintura completa" },
    { id: "reparo-de-para-choque", label: "Reparo de para-choque" },
    { id: "reparo-de-batida", label: "Reparo de batida" },
  ],
  "pneus": [
    { id: "troca-de-pneus", label: "Troca de pneus" },
    { id: "reparo-de-pneu", label: "Reparo de pneu" },
    { id: "rodizio-de-pneus", label: "Rodízio de pneus" },
    { id: "reforma-de-rodas", label: "Reforma de rodas" },
  ],
  "escapamento": [
    { id: "troca-de-silencioso", label: "Troca de silencioso" },
    { id: "troca-de-catalisador", label: "Troca de catalisador" },
    { id: "solda-de-escapamento", label: "Solda de escapamento" },
  ],
  "som": [
    { id: "instalacao-de-multimidia", label: "Instalação de multimídia" },
    { id: "instalacao-de-alto-falantes", label: "Instalação de alto-falantes" },
    { id: "instalacao-de-camera-de-re", label: "Instalação de câmera de ré" },
    { id: "instalacao-de-alarme", label: "Instalação de alarme" },
  ],
  "acessorios": [
    { id: "instalacao-de-antena-shark", label: "Instalação de antena shark" },
    { id: "instalacao-de-engate", label: "Instalação de engate" },
    { id: "instalacao-de-rack", label: "Instalação de rack" },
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
