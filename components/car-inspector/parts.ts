import { msg } from "@/lib/i18n/translator"
import {
  ArrowUpDown,
  Armchair,
  Car,
  Cog,
  Disc3,
  Fan,
  Fuel,
  Thermometer,
  Waypoints,
  Zap,
  type LucideIcon,
} from "lucide-react"

import { isAlertOverdue, type Alert } from "@/lib/vehicle-store"
import type { BodyType } from "./body-types"

export type Position = "fl" | "fr" | "rl" | "rr" | "left" | "right" | "front" | "rear"

export type SystemId =
  | "body"
  | "engine"
  | "cooling"
  | "climate"
  | "electrical"
  | "transmission"
  | "suspension"
  | "wheels"
  | "exhaust"
  | "interior"

export const systems: { id: SystemId; label: string; icon: LucideIcon }[] = [
  { id: "body", label: msg("Carroceria"), icon: Car },
  { id: "engine", label: msg("Motor"), icon: Cog },
  { id: "cooling", label: msg("Arrefecimento"), icon: Thermometer },
  { id: "climate", label: msg("Climatização"), icon: Fan },
  { id: "electrical", label: msg("Elétrica"), icon: Zap },
  { id: "transmission", label: msg("Transmissão"), icon: Waypoints },
  { id: "suspension", label: msg("Suspensão e direção"), icon: ArrowUpDown },
  { id: "wheels", label: msg("Rodas e freios"), icon: Disc3 },
  { id: "exhaust", label: msg("Escape e combustível"), icon: Fuel },
  { id: "interior", label: msg("Interior"), icon: Armchair },
]

interface PartInfo {
  label: string
  system: SystemId
  description: string
  /** Para peças que se repetem no carro: o nome completo de cada unidade, já que a ordem das palavras muda entre idiomas. */
  positions?: Partial<Record<Position, string>>
}

/** Os ids são usados em fotos, anotações, alertas e manutenções: não renomeie. */
export const partInfo: Record<string, PartInfo> = {
  front: {
    label: msg("Frente"),
    system: "body",
    description: msg(
      "A frente do veículo inclui o para-choque dianteiro, grade e carenagem. Protege o motor e componentes internos contra impactos frontais. Inspecione regularmente por trincas ou desalinhamentos."
    ),
  },
  hood: {
    label: msg("Capô"),
    system: "body",
    description: msg(
      "O capô protege o compartimento do motor e seus componentes contra água, sujeira e detritos. Verifique regularmente o amortecedor do capô e a trava de segurança."
    ),
  },
  bumpers: {
    label: msg("Para-choques"),
    system: "body",
    positions: {
      front: msg("Para-choque dianteiro"),
      rear: msg("Para-choque traseiro"),
    },
    description: msg(
      "Os para-choques absorvem impactos em colisões de baixa velocidade, protegendo a estrutura do veículo. Inspecione por deformações, trincas ou fixação solta."
    ),
  },
  doors: {
    label: msg("Portas"),
    system: "body",
    positions: {
      fl: msg("Porta dianteira esquerda"),
      fr: msg("Porta dianteira direita"),
      rl: msg("Porta traseira esquerda"),
      rr: msg("Porta traseira direita"),
    },
    description: msg(
      "As portas fornecem acesso ao veículo e proteção lateral. Verifique fechaduras, dobradiças, vedação de borracha e funcionamento dos vidros elétricos."
    ),
  },
  roof: {
    label: msg("Teto"),
    system: "body",
    description: msg(
      "O teto protege a cabine e faz parte da estrutura do veículo. Verifique amassados, corrosão, infiltrações e a vedação do teto solar, se houver."
    ),
  },
  rear: {
    label: msg("Laterais traseiras e lanternas"),
    system: "body",
    description: msg(
      "A traseira inclui para-choque traseiro, lanternas e porta-malas. Verifique as luzes de freio, ré e seta regularmente para garantir visibilidade."
    ),
  },
  trunk: {
    label: msg("Tampa traseira"),
    system: "body",
    description: msg(
      "A tampa traseira protege a carga. Verifique a vedação contra água, os amortecedores ou dobradiças e o funcionamento da trava."
    ),
  },
  bed: {
    label: msg("Caçamba"),
    system: "body",
    description: msg(
      "A caçamba recebe a carga da picape. Verifique amassados, corrosão, o protetor e os pontos de amarração."
    ),
  },
  mirrors: {
    label: msg("Retrovisores"),
    system: "body",
    positions: {
      left: msg("Retrovisor esquerdo"),
      right: msg("Retrovisor direito"),
    },
    description: msg(
      "Os retrovisores são essenciais para a visibilidade lateral e traseira. Verifique ajuste, trincas no espelho e funcionamento do sistema elétrico de regulagem."
    ),
  },
  windshield: {
    label: msg("Para-brisa"),
    system: "body",
    description: msg(
      "O para-brisa protege contra vento, chuva e detritos. Trincas pequenas podem se expandir rapidamente. Mantenha as palhetas do limpador em bom estado."
    ),
  },
  windows: {
    label: msg("Vidros"),
    system: "body",
    positions: {
      fl: msg("Vidro dianteiro esquerdo"),
      fr: msg("Vidro dianteiro direito"),
      rl: msg("Vidro traseiro esquerdo"),
      rr: msg("Vidro traseiro direito"),
      rear: msg("Vidro traseiro"),
    },
    description: msg(
      "Os vidros laterais e traseiro proporcionam visibilidade e proteção. Verifique o funcionamento dos vidros elétricos, vedação e integridade do vidro."
    ),
  },
  chassis: {
    label: msg("Chassi"),
    system: "body",
    description: msg(
      "O chassi é a estrutura base do veículo. Suporta todos os componentes mecânicos e a carroceria. Inspecione por corrosão, trincas ou danos estruturais."
    ),
  },
  engine: {
    label: msg("Motor"),
    system: "engine",
    description: msg(
      "O motor é o coração do veículo, responsável por converter combustível em energia mecânica. Manutenção regular de óleo, filtros e correia é essencial para a longevidade."
    ),
  },
  sparkplugs: {
    label: msg("Velas e bobinas"),
    system: "engine",
    description: msg(
      "As velas geram a faísca da combustão. Falhas na partida, marcha lenta irregular e consumo alto são sinais de desgaste. Troque no prazo do manual."
    ),
  },
  throttle: {
    label: msg("Corpo de borboleta (TBI)"),
    system: "engine",
    description: msg(
      "O corpo de borboleta controla o ar que entra no motor. O acúmulo de sujeira causa marcha lenta irregular e engasgos, e a limpeza costuma resolver."
    ),
  },
  airfilter: {
    label: msg("Filtro de ar"),
    system: "engine",
    description: msg(
      "O filtro de ar impede que poeira chegue ao motor. Saturado, aumenta o consumo e reduz a potência. Troque antes se rodar em estradas de terra."
    ),
  },
  belts: {
    label: msg("Correias e polias"),
    system: "engine",
    description: msg(
      "As correias movem alternador, bomba e compressor. Procure trincas, folga e chiados. A ruptura pode parar o carro."
    ),
  },
  radiator: {
    label: msg("Radiador e ventoinhas"),
    system: "cooling",
    description: msg(
      "O radiador dissipa o calor do motor. Verifique vazamentos, aletas obstruídas e o acionamento das ventoinhas."
    ),
  },
  coolant: {
    label: msg("Reservatório e mangueiras"),
    system: "cooling",
    description: msg(
      "O nível do líquido deve ficar entre as marcas, com o motor frio. Queda frequente indica vazamento. Nunca abra a tampa com o motor quente."
    ),
  },
  compressor: {
    label: msg("Compressor do ar"),
    system: "climate",
    description: msg(
      "O compressor pressuriza o gás do ar-condicionado. Ruído ao ligar, ar pouco frio ou vazamento de óleo pedem revisão."
    ),
  },
  condenser: {
    label: msg("Condensador"),
    system: "climate",
    description: msg(
      "O condensador fica na frente do radiador e resfria o gás. Sujeira e impactos de pedra reduzem o rendimento ou causam vazamento."
    ),
  },
  evaporator: {
    label: msg("Caixa de ar e evaporador"),
    system: "climate",
    description: msg(
      "O evaporador resfria o ar que entra na cabine. Mau cheiro e baixa vazão indicam necessidade de higienização."
    ),
  },
  cabinfilter: {
    label: msg("Filtro de cabine"),
    system: "climate",
    description: msg(
      "O filtro de cabine retém poeira e pólen. Troque uma vez por ano, ou antes se houver cheiro ou pouca vazão de ar."
    ),
  },
  vents: {
    label: msg("Difusores de ar"),
    system: "climate",
    description: msg(
      "Os difusores direcionam o ar na cabine. Verifique a vazão, as aletas e a mudança entre pés, painel e para-brisa."
    ),
  },
  battery: {
    label: msg("Bateria"),
    system: "electrical",
    description: msg(
      "A bateria alimenta a partida e os módulos. Partida lenta, terminais oxidados e mais de três anos de uso pedem um teste de carga."
    ),
  },
  alternator: {
    label: msg("Alternador"),
    system: "electrical",
    description: msg(
      "O alternador recarrega a bateria com o motor ligado. Luz de bateria acesa no painel e faróis fracos são sinais de falha."
    ),
  },
  starter: {
    label: msg("Motor de partida"),
    system: "electrical",
    description: msg(
      "O motor de partida gira o motor na ignição. Estalos sem girar ou partidas intermitentes indicam desgaste."
    ),
  },
  fusebox: {
    label: msg("Caixa de fusíveis"),
    system: "electrical",
    description: msg(
      "Os fusíveis protegem os circuitos. Se um queimar de novo depois da troca, procure o curto. Nunca use um de amperagem maior."
    ),
  },
  headlights: {
    label: msg("Faróis"),
    system: "electrical",
    positions: {
      left: msg("Farol esquerdo"),
      right: msg("Farol direito"),
    },
    description: msg(
      "Os faróis proporcionam visibilidade durante a noite e condições adversas. Verifique regularmente o alinhamento, lâmpadas queimadas e lentes opacas ou amareladas."
    ),
  },
  gearbox: {
    label: msg("Câmbio"),
    system: "transmission",
    description: msg(
      "O câmbio leva a força do motor às rodas. Trancos, ruídos e vazamentos pedem revisão. O óleo também tem prazo de troca."
    ),
  },
  driveshafts: {
    label: msg("Semieixos e coifas"),
    system: "transmission",
    description: msg(
      "Os semieixos ligam o câmbio às rodas. Estalos em curva e coifas rasgadas indicam desgaste das juntas homocinéticas."
    ),
  },
  shocks: {
    label: msg("Amortecedores e molas"),
    system: "suspension",
    positions: {
      fl: msg("Amortecedor dianteiro esquerdo"),
      fr: msg("Amortecedor dianteiro direito"),
      rl: msg("Amortecedor traseiro esquerdo"),
      rr: msg("Amortecedor traseiro direito"),
    },
    description: msg(
      "Os amortecedores mantêm os pneus no chão. Vazamento de óleo, balanço excessivo e desgaste irregular dos pneus pedem a troca, sempre em pares."
    ),
  },
  mounts: {
    label: msg("Coxins dos amortecedores"),
    system: "suspension",
    positions: {
      left: msg("Coxim esquerdo"),
      right: msg("Coxim direito"),
    },
    description: msg(
      "Os coxins isolam a vibração entre o amortecedor e a carroceria. Batidas secas em buracos e ruído ao esterçar indicam desgaste."
    ),
  },
  controlarms: {
    label: msg("Bandejas"),
    system: "suspension",
    positions: {
      left: msg("Bandeja esquerda"),
      right: msg("Bandeja direita"),
    },
    description: msg(
      "As bandejas ligam a roda à carroceria. Buchas gastas e pivôs com folga causam ruídos e tiram o alinhamento."
    ),
  },
  stabilizer: {
    label: msg("Barra estabilizadora"),
    system: "suspension",
    description: msg(
      "A barra estabilizadora reduz a inclinação nas curvas. Barulho em piso irregular costuma vir das bieletas ou das buchas."
    ),
  },
  steering: {
    label: msg("Direção"),
    system: "suspension",
    description: msg(
      "A caixa de direção vira as rodas. Folga no volante, peso excessivo e o carro puxando para um lado pedem inspeção."
    ),
  },
  brakes: {
    label: msg("Freios"),
    system: "wheels",
    positions: {
      fl: msg("Freio dianteiro esquerdo"),
      fr: msg("Freio dianteiro direito"),
      rl: msg("Freio traseiro esquerdo"),
      rr: msg("Freio traseiro direito"),
    },
    description: msg(
      "Pastilhas, discos e fluido são itens de segurança. Chiado, vibração ao frear ou pedal baixo pedem revisão imediata."
    ),
  },
  tires: {
    label: msg("Pneus"),
    system: "wheels",
    positions: {
      fl: msg("Pneu dianteiro esquerdo"),
      fr: msg("Pneu dianteiro direito"),
      rl: msg("Pneu traseiro esquerdo"),
      rr: msg("Pneu traseiro direito"),
    },
    description: msg(
      "Os pneus são o único ponto de contato do veículo com o solo. Calibragem correta, profundidade do sulco e alinhamento são críticos para segurança e economia de combustível."
    ),
  },
  wheels: {
    label: msg("Rodas"),
    system: "wheels",
    positions: {
      fl: msg("Roda dianteira esquerda"),
      fr: msg("Roda dianteira direita"),
      rl: msg("Roda traseira esquerda"),
      rr: msg("Roda traseira direita"),
    },
    description: msg(
      "As rodas suportam os pneus e transmitem força de tração. Verifique balanceamento, empenamento, trincas e aperto dos parafusos regularmente."
    ),
  },
  spare: {
    label: msg("Estepe"),
    system: "wheels",
    description: msg(
      "Calibre o estepe junto com os outros pneus e confira se macaco, chave de roda e triângulo estão no carro."
    ),
  },
  exhaust: {
    label: msg("Escapamento"),
    system: "exhaust",
    description: msg(
      "O escapamento conduz os gases e reduz o ruído. Barulho alto, ferrugem e suportes soltos pedem reparo."
    ),
  },
  catalyst: {
    label: msg("Catalisador"),
    system: "exhaust",
    description: msg(
      "O catalisador reduz a emissão de poluentes. Perda de potência e cheiro forte podem indicar entupimento."
    ),
  },
  fueltank: {
    label: msg("Tanque de combustível"),
    system: "exhaust",
    description: msg(
      "O tanque armazena o combustível. Cheiro forte ou manchas no chão indicam vazamento. Evite rodar sempre na reserva."
    ),
  },
  dashboard: {
    label: msg("Painel e console"),
    system: "interior",
    description: msg(
      "O painel reúne os instrumentos e comandos. Luz de advertência que não apaga depois da partida deve ser verificada."
    ),
  },
  steeringwheel: {
    label: msg("Volante"),
    system: "interior",
    description: msg(
      "Verifique o revestimento, os comandos, a buzina e a luz do airbag. Vibração no volante costuma ser balanceamento."
    ),
  },
  seats: {
    label: msg("Bancos e cintos"),
    system: "interior",
    positions: {
      fl: msg("Banco dianteiro esquerdo"),
      fr: msg("Banco dianteiro direito"),
      rear: msg("Banco traseiro"),
    },
    description: msg(
      "Verifique o trilho, o revestimento e as travas dos cintos. Um cinto que não recolhe ou não trava precisa ser trocado."
    ),
  },
}

/** Peças que só aparecem com a carroceria transparente. */
const VISIBLE_OUTSIDE = new Set(["headlights", "tires", "wheels"])

export function isInternal(part: string) {
  const info = partInfo[part]
  return !!info && ((info.system !== "body" && !VISIBLE_OUTSIDE.has(part)) || part === "chassis")
}

export function partsOf(system: SystemId, bodyType: BodyType) {
  return Object.keys(partInfo).filter((id) => partInfo[id].system === system && (id !== "bed" || bodyType === "pickup"))
}

export function positionsOf(part: string) {
  return Object.keys(partInfo[part]?.positions ?? {}) as Position[]
}

/** Nome da peça em português, para exibir com `t(...)`. */
export function pieceLabel(part: string, position?: Position | null) {
  const info = partInfo[part]
  if (!info) return part
  return (position && info.positions?.[position]) || info.label
}

export type AlertLevel = "attention" | "critical"

export function alertLevel(alert: Alert): AlertLevel {
  return alert.severity === "critical" || isAlertOverdue(alert) ? "critical" : "attention"
}

/** Um alerta sem posição vale para todas as unidades da peça (por exemplo, os quatro pneus). */
export function alertMatches(alert: Alert, part: string, position?: Position | null) {
  if (alert.part !== part) return false
  return !alert.partPosition || !position || alert.partPosition === position
}

export function pieceAlertLevel(alerts: Alert[], part: string, position?: Position) {
  const matching = alerts.filter((a) => !a.completed && alertMatches(a, part, position))
  if (matching.length === 0) return null
  return matching.some((a) => alertLevel(a) === "critical") ? "critical" : "attention"
}
