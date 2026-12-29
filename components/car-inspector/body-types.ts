import { msg } from "@/lib/i18n/translator"

export type BodyType = "sedan" | "hatch" | "suv" | "pickup"

/** Medidas em metros no espaço de desenho; `lift` e `scaleY` levam a carroceria à altura real. */
export interface CarSpec {
  lengthFront: number
  lengthRear: number
  /** Quanto maior, mais quadrada é a traseira vista de cima. */
  rearSquareness: number
  /** Linha de cintura, capô e tampa: pares [x, altura]. */
  profile: [number, number][]
  frontAxle: number
  rearAxle: number
  wheelRadius: number
  archRadius: number
  lift: number
  scaleY: number
  pillarA: [number, number]
  pillarC: [number, number]
  pillarCWidth: number
  roof: { height: number; middle: number; half: number }
  rearDoorEnd: number
  rear: "trunk" | "hatch" | "bed"
}

export const bodyTypes: Record<BodyType, { label: string; spec: CarSpec }> = {
  sedan: {
    label: msg("Sedã"),
    spec: {
      lengthFront: 2.25,
      lengthRear: 2.25,
      rearSquareness: 4.5,
      profile: [
        [-2.4, 0.98],
        [-1.7, 1.03],
        [-0.5, 1.0],
        [0.9, 0.95],
        [1.6, 0.87],
        [2.05, 0.785],
        [2.3, 0.72],
      ],
      frontAxle: 1.38,
      rearAxle: -1.35,
      wheelRadius: 0.34,
      archRadius: 0.4,
      lift: 0,
      scaleY: 1,
      pillarA: [0.93, 0.2],
      pillarC: [-1.66, -0.95],
      pillarCWidth: 0.24,
      roof: { height: 1.385, middle: -0.35, half: 0.7 },
      rearDoorEnd: -0.942,
      rear: "trunk",
    },
  },
  hatch: {
    label: msg("Hatch"),
    spec: {
      lengthFront: 2.2,
      lengthRear: 2.0,
      rearSquareness: 6,
      profile: [
        [-2.2, 1.03],
        [-1.6, 1.04],
        [-0.5, 1.0],
        [0.9, 0.95],
        [1.6, 0.88],
        [2.0, 0.8],
        [2.3, 0.71],
      ],
      frontAxle: 1.38,
      rearAxle: -1.24,
      wheelRadius: 0.33,
      archRadius: 0.395,
      lift: 0.005,
      scaleY: 1.04,
      pillarA: [0.93, 0.26],
      pillarC: [-1.79, -1.42],
      pillarCWidth: 0.3,
      roof: { height: 1.385, middle: -0.4, half: 1.0 },
      rearDoorEnd: -0.838,
      rear: "hatch",
    },
  },
  suv: {
    label: msg("SUV"),
    spec: {
      lengthFront: 2.25,
      lengthRear: 2.32,
      rearSquareness: 7,
      profile: [
        [-2.5, 1.0],
        [-1.9, 1.01],
        [-0.5, 0.99],
        [0.9, 0.97],
        [1.6, 0.925],
        [2.05, 0.86],
        [2.3, 0.78],
      ],
      frontAxle: 1.4,
      rearAxle: -1.38,
      wheelRadius: 0.375,
      archRadius: 0.435,
      lift: 0.045,
      scaleY: 1.165,
      pillarA: [0.93, 0.34],
      pillarC: [-2.1, -1.78],
      pillarCWidth: 0.24,
      roof: { height: 1.39, middle: -0.6, half: 1.5 },
      rearDoorEnd: -0.935,
      rear: "hatch",
    },
  },
  pickup: {
    label: msg("Picape"),
    spec: {
      lengthFront: 2.25,
      lengthRear: 2.85,
      rearSquareness: 12,
      profile: [
        [-3, 1.0],
        [-1.2, 1.0],
        [-0.5, 0.99],
        [0.9, 0.98],
        [1.6, 0.955],
        [2.05, 0.9],
        [2.3, 0.82],
      ],
      frontAxle: 1.4,
      rearAxle: -1.88,
      wheelRadius: 0.39,
      archRadius: 0.44,
      lift: 0.09,
      scaleY: 1.19,
      pillarA: [0.93, 0.36],
      pillarC: [-1.04, -0.9],
      pillarCWidth: 0.12,
      roof: { height: 1.39, middle: -0.25, half: 0.95 },
      rearDoorEnd: -0.98,
      rear: "bed",
    },
  },
}

const MODEL_HINTS: [BodyType, RegExp][] = [
  [
    "pickup",
    /\b(hilux|tacoma|tundra|f-?\d{3}|ranger|maverick|silverado|colorado|s-?10|montana|strada|toro|saveiro|amarok|frontier|titan|ridgeline|gladiator|santa cruz|oroch|l200|cybertruck|ram)\b/i,
  ],
  [
    "suv",
    /\b(rav4|corolla cross|highlander|4runner|sequoia|land cruiser|sw4|venza|[chw]r-?v|pilot|passport|escape|explorer|expedition|edge|bronco|ecosport|equinox|traverse|tahoe|suburban|trailblazer|tracker|trax|blazer|x[1-7]|ix|gl[abces]|g-class|q[3-8]|tiguan|atlas|taos|t-cross|nivus|touareg|rogue|kicks|murano|pathfinder|armada|juke|tucson|santa fe|palisade|kona|creta|venue|sportage|sorento|telluride|seltos|niro|cx-?\d+|forester|outback|ascent|crosstrek|wrangler|cherokee|compass|renegade|commander|model [xy]|cayenne|macan|xc\d+|[rnlgu]x|purosangue|urus)\b/i,
  ],
  [
    "hatch",
    /\b(yaris|prius|fit|focus|fiesta|ka|spark|sonic|bolt|onix|golf|gti|polo|gol|fox|up|leaf|versa note|march|accent|veloster|hb20|elantra gt|rio|soul|mazda ?2|impreza|i3|a3|c30|ct|sandero|kwid|argo|mobi|uno|palio)\b/i,
  ],
]

/** Palpite pelo nome do modelo; o usuário pode trocar na tela. */
export function guessBodyType(modelName: string): BodyType {
  return MODEL_HINTS.find(([, pattern]) => pattern.test(modelName))?.[0] ?? "sedan"
}

export const paintColors = [
  { label: msg("Azul-aço"), value: "#69789a" },
  { label: msg("Branco"), value: "#e6e8ea" },
  { label: msg("Prata"), value: "#a3a9b1" },
  { label: msg("Cinza"), value: "#4a4f57" },
  { label: msg("Preto"), value: "#15171a" },
  { label: msg("Vermelho"), value: "#9c1f24" },
  { label: msg("Azul"), value: "#1d478f" },
  { label: msg("Verde"), value: "#2f5a45" },
  { label: msg("Bege"), value: "#a89a80" },
]
export const DEFAULT_PAINT = paintColors[0].value
