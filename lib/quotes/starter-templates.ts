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

/** Pontos de partida sem preço: cada oficina ajusta e guarda como modelo próprio. */
export const starterTemplates: StarterTemplate[] = [
  template(
    "suspensao-dianteira",
    ["suspensao-freios", "mecanica"],
    "Suspensão dianteira",
    "Substituir os componentes gastos da suspensão dianteira, dos dois lados, e alinhar a direção no final.",
    [
      service("troca-de-amortecedores"),
      service("troca-de-coxins"),
      service("troca-de-barra-estabilizadora"),
      service("alinhamento"),
      part("Amortecedor dianteiro", 2),
      part("Coxim dianteiro", 2),
      part("Barra estabilizadora"),
      part("Bieleta da barra estabilizadora", 2),
    ]
  ),
  template(
    "freios-dianteiros",
    ["suspensao-freios", "mecanica"],
    "Freios dianteiros",
    "Trocar pastilhas e discos do eixo dianteiro e conferir o fluido de freio.",
    [
      service("troca-de-pastilhas-de-freio"),
      service("troca-de-discos-de-freio"),
      part("Jogo de pastilhas dianteiras"),
      part("Disco de freio dianteiro", 2),
      part("Fluido de freio 500 ml"),
    ]
  ),
  template(
    "troca-de-oleo",
    ["mecanica"],
    "Troca de óleo e filtros",
    "Trocar o óleo do motor, com a especificação do manual, e os filtros.",
    [service("troca-de-oleo-e-filtro"), part("Óleo do motor 1 L", 4), part("Filtro de óleo"), part("Filtro de ar")]
  ),
  template(
    "correia-dentada",
    ["mecanica"],
    "Correia dentada",
    "Trocar a correia dentada junto com o tensor e verificar a bomba d'água.",
    [service("troca-de-correia-dentada"), part("Kit correia dentada e tensor"), part("Bomba d'água")]
  ),
  template(
    "alinhamento-e-balanceamento",
    ["alinhamento", "pneus"],
    "Alinhamento e balanceamento",
    "Alinhar a direção e balancear as quatro rodas.",
    [service("alinhamento"), { ...service("balanceamento"), quantity: 4 }]
  ),
  template(
    "tbi-e-velas",
    ["ignicao-injecao", "mecanica"],
    "Limpeza de TBI e velas",
    "Limpar o corpo de borboleta, trocar as velas e conferir a leitura do scanner.",
    [service("diagnostico-com-scanner"), service("limpeza-de-tbi"), service("troca-de-velas"), part("Vela de ignição", 4)]
  ),
  template(
    "bateria",
    ["eletrica"],
    "Bateria e carga",
    "Trocar a bateria e testar a carga do alternador.",
    [service("troca-de-bateria"), part("Bateria 60 Ah")]
  ),
  template(
    "ar-condicionado",
    ["ar-condicionado"],
    "Revisão do ar-condicionado",
    "Higienizar o sistema, trocar o filtro de cabine e completar a carga de gás.",
    [
      service("higienizacao-do-ar-condicionado"),
      service("troca-de-filtro-de-cabine"),
      service("carga-de-gas"),
      part("Filtro de cabine"),
    ]
  ),
  template(
    "para-choque",
    ["funilaria"],
    "Reparo e pintura de para-choque",
    "Reparar o para-choque e pintar na cor original.",
    [service("reparo-de-para-choque"), service("pintura-de-peca"), part("Grampos de fixação")]
  ),
  template(
    "insulfilm",
    ["fume"],
    "Aplicação de insulfilm",
    "Remover a película antiga, se houver, e aplicar a nova dentro da transparência permitida por lei.",
    [service("aplicacao-de-insulfilm"), part("Película para o carro inteiro")]
  ),
]

export const starterTemplatesFor = (specialties: string[]) =>
  starterTemplates.filter((starter) => starter.specialties.some((id) => specialties.includes(id)))
