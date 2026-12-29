import { msg, type Translator } from "@/lib/i18n/translator"
import { serviceTypes } from "@/lib/shops/specialties"
import type { QuoteContent, QuoteItemContent } from "./types"

export interface StarterTemplate {
  id: string
  /** Aparece para lojas com qualquer uma destas especialidades. */
  specialties: string[]
  content: QuoteContent
}

const labels = new Map(Object.values(serviceTypes).flat().map((type) => [type.id, type.label]))

const blank = { description: "", brand: null, partCode: null, unitPriceCents: null, suppliedBy: "shop" } as const
const service = (id: string): QuoteItemContent => ({
  ...blank,
  kind: "service",
  serviceType: id,
  name: labels.get(id) ?? id,
  quantity: 1,
})
const part = (name: string, quantity = 1): QuoteItemContent => ({ ...blank, kind: "part", serviceType: null, name, quantity })

const template = (id: string, specialties: string[], title: string, plan: string, items: QuoteItemContent[]) => ({
  id,
  specialties,
  content: { title, plan, executionDays: null, warrantyDays: null, items },
})

/** Os textos entram no orçamento no idioma de quem o escreve. */
export const translateStarter = ({ content }: StarterTemplate, t: Translator["t"]): QuoteContent => ({
  ...content,
  title: t(content.title),
  plan: t(content.plan),
  items: content.items.map((item) => ({ ...item, name: t(item.name) })),
})

/** Pontos de partida sem preço: cada oficina ajusta e guarda como modelo próprio. */
export const starterTemplates: StarterTemplate[] = [
  template(
    "suspensao-dianteira",
    ["suspensao-freios", "mecanica"],
    msg("Suspensão dianteira"),
    msg("Substituir os componentes gastos da suspensão dianteira, dos dois lados, e alinhar a direção no final."),
    [
      service("troca-de-amortecedores"),
      service("troca-de-coxins"),
      service("troca-de-barra-estabilizadora"),
      service("alinhamento"),
      part(msg("Amortecedor dianteiro"), 2),
      part(msg("Coxim dianteiro"), 2),
      part(msg("Barra estabilizadora")),
      part(msg("Bieleta da barra estabilizadora"), 2),
    ]
  ),
  template(
    "freios-dianteiros",
    ["suspensao-freios", "mecanica"],
    msg("Freios dianteiros"),
    msg("Trocar pastilhas e discos do eixo dianteiro e conferir o fluido de freio."),
    [
      service("troca-de-pastilhas-de-freio"),
      service("troca-de-discos-de-freio"),
      part(msg("Jogo de pastilhas dianteiras")),
      part(msg("Disco de freio dianteiro"), 2),
      part(msg("Fluido de freio 500 ml")),
    ]
  ),
  template(
    "troca-de-oleo",
    ["mecanica"],
    msg("Troca de óleo e filtros"),
    msg("Trocar o óleo do motor, com a especificação do manual, e os filtros."),
    [service("troca-de-oleo-e-filtro"), part(msg("Óleo do motor 1 L"), 4), part(msg("Filtro de óleo")), part(msg("Filtro de ar"))]
  ),
  template(
    "correia-dentada",
    ["mecanica"],
    msg("Correia dentada"),
    msg("Trocar a correia dentada junto com o tensor e verificar a bomba d'água."),
    [service("troca-de-correia-dentada"), part(msg("Kit correia dentada e tensor")), part(msg("Bomba d'água"))]
  ),
  template(
    "alinhamento-e-balanceamento",
    ["alinhamento", "pneus"],
    msg("Alinhamento e balanceamento"),
    msg("Alinhar a direção e balancear as quatro rodas."),
    [service("alinhamento"), { ...service("balanceamento"), quantity: 4 }]
  ),
  template(
    "tbi-e-velas",
    ["ignicao-injecao", "mecanica"],
    msg("Limpeza de TBI e velas"),
    msg("Limpar o corpo de borboleta, trocar as velas e conferir a leitura do scanner."),
    [service("diagnostico-com-scanner"), service("limpeza-de-tbi"), service("troca-de-velas"), part(msg("Vela de ignição"), 4)]
  ),
  template(
    "bateria",
    ["eletrica"],
    msg("Bateria e carga"),
    msg("Trocar a bateria e testar a carga do alternador."),
    [service("troca-de-bateria"), part(msg("Bateria 60 Ah"))]
  ),
  template(
    "ar-condicionado",
    ["ar-condicionado"],
    msg("Revisão do ar-condicionado"),
    msg("Higienizar o sistema, trocar o filtro de cabine e completar a carga de gás."),
    [
      service("higienizacao-do-ar-condicionado"),
      service("troca-de-filtro-de-cabine"),
      service("carga-de-gas"),
      part(msg("Filtro de cabine")),
    ]
  ),
  template(
    "para-choque",
    ["funilaria"],
    msg("Reparo e pintura de para-choque"),
    msg("Reparar o para-choque e pintar na cor original."),
    [service("reparo-de-para-choque"), service("pintura-de-peca"), part(msg("Grampos de fixação"))]
  ),
  template(
    "insulfilm",
    ["fume"],
    msg("Aplicação de insulfilm"),
    msg("Remover a película antiga, se houver, e aplicar a nova dentro da transparência permitida por lei."),
    [service("aplicacao-de-insulfilm"), part(msg("Película para o carro inteiro"))]
  ),
]

export const starterTemplatesFor = (specialties: string[]) =>
  starterTemplates.filter((starter) => starter.specialties.some((id) => specialties.includes(id)))
