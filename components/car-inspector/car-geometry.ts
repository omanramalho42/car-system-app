import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { bodyTypes, type BodyType, type CarSpec } from "./body-types"
import type { Position } from "./parts"

/*
 * Carro genérico gerado por código, em metros: +x é a frente, +y é para cima e +z é
 * o lado direito. Cada carroceria é um conjunto de medidas (body-types.ts). Todos os painéis
 * são recortes da mesma superfície, por isso as bordas de peças vizinhas sempre se encontram.
 */

export type MaterialKind =
  | "paint"
  | "glass"
  | "trim"
  | "rubber"
  | "alloy"
  | "metal"
  | "lamp"
  | "tail"
  | "engine"
  | "accent"
  | "darkAlloy"
  | "copper"
  | "plastic"
  | "aluminium"
  | "fabric"
  | "cooling"

export interface PieceMesh {
  geometry: THREE.BufferGeometry
  material: MaterialKind
}

export interface Piece {
  key: string
  part: string
  position?: Position
  anchor: [number, number, number]
  meshes: PieceMesh[]
}

type Vec3 = [number, number, number]
type Plan = { x: number; z: number; nx: number; nz: number }

export interface CarModel {
  pieces: Piece[]
  shell: THREE.BufferGeometry
  hoodPivot: Vec3
  trunkPivot: Vec3
  /** Ângulo da tampa traseira aberta. */
  trunkAngle: number
  /** Peças que giram junto com a tampa traseira. */
  trunkKeys: string[]
  height: number
  center: number
  span: number
}

const WIDTH = 0.9
const FRONT_EXP = 4.5
const SHOULDER = 0.09
/** Divisões do contorno da frente e da traseira. */
const WRAP = 144

const lerp = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp

function range(from: number, to: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i) => lerp(from, to, i / steps))
}

function grid(rows: Vec3[][]) {
  const cols = rows[0].length
  const index: number[] = []
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(rows.flat(2), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

function merge(list: THREE.BufferGeometry[]) {
  const clean = list.map((g) => {
    const flat = g.index ? g.toNonIndexed() : g.clone()
    flat.deleteAttribute("uv")
    return flat
  })
  return mergeGeometries(clean)!
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rotZ = 0) {
  return new THREE.BoxGeometry(w, h, d).rotateZ(rotZ).translate(x, y, z)
}

function cylinder(r: number, length: number, axis: "x" | "y" | "z", x: number, y: number, z: number) {
  const g = new THREE.CylinderGeometry(r, r, length, 28)
  if (axis === "x") g.rotateZ(Math.PI / 2)
  if (axis === "z") g.rotateX(Math.PI / 2)
  return g.translate(x, y, z)
}

function rounded(w: number, h: number, d: number, x: number, y: number, z: number, radius = 0.02) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z)
}

function tube(points: Vec3[], radius: number, closed = false) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    closed,
    "catmullrom",
    0.3
  )
  return new THREE.TubeGeometry(curve, points.length * 10, radius, 10, closed)
}

function coil(x: number, z: number, y0: number, y1: number, radius: number, turns: number) {
  const points = range(0, 1, turns * 14).map((t): Vec3 => {
    const a = t * turns * Math.PI * 2
    return [x + Math.cos(a) * radius, lerp(y0, y1, t), z + Math.sin(a) * radius]
  })
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.TubeGeometry(curve, turns * 20, 0.011, 7)
}

const LEFT = -1
const RIGHT = 1
const sides = [
  { side: LEFT, name: "left" as Position, front: "fl" as Position, rear: "rl" as Position },
  { side: RIGHT, name: "right" as Position, front: "fr" as Position, rear: "rr" as Position },
]

function createModel(spec: CarSpec): CarModel {
  // Altura do eixo da roda no espaço de desenho da carroceria.
  const toDesign = (y: number) => (y - spec.lift) / spec.scaleY
  const AXLE_Y = toDesign(spec.wheelRadius)
  const CABIN_REAR = spec.pillarC[0]
  const TAIL_START = spec.lengthRear - 0.295
  const place = <T extends THREE.BufferGeometry>(g: T) => g.scale(1, spec.scaleY, 1).translate(0, spec.lift, 0)
  const length = (x: number) => (x >= 0 ? spec.lengthFront : spec.lengthRear)
  const exponent = (x: number) => (x >= 0 ? FRONT_EXP : spec.rearSquareness)

  // ---------- Superfície da carroceria ----------

  const profileCurve = new THREE.SplineCurve(spec.profile.map(([x, y]) => new THREE.Vector2(x, y)))
  const profileSamples = profileCurve.getPoints(300)

  /** Altura da linha de cintura, do capô e da tampa traseira ao longo do carro. */
  function beltY(x: number) {
    const i = profileSamples.findIndex((p) => p.x >= x)
    if (i <= 0) return profileSamples[i === 0 ? 0 : profileSamples.length - 1].y
    const a = profileSamples[i - 1]
    const b = profileSamples[i]
    return lerp(a.y, b.y, (x - a.x) / (b.x - a.x))
  }

  function topY(x: number, z: number) {
    return beltY(x) + 0.045 * (1 - (z / 0.85) ** 2)
  }

  function planZ(x: number) {
    const e = exponent(x)
    return WIDTH * (1 - Math.min(1, Math.abs(x / length(x))) ** e) ** (1 / e)
  }

  /** Distância até a frente (dir = 1) ou a traseira (dir = -1) em uma dada largura. */
  function planX(z: number, dir: number) {
    const e = exponent(dir)
    return length(dir) * (1 - Math.abs(z / WIDTH) ** e) ** (1 / e)
  }

  function planPoint(x: number, z: number): Plan {
    const e = exponent(x)
    const l = length(x)
    const gx = (Math.sign(x) * Math.abs(x / l) ** (e - 1)) / l
    const gz = (Math.sign(z) * Math.abs(z / WIDTH) ** (e - 1)) / WIDTH
    const n = Math.hypot(gx, gz) || 1
    return { x, z, nx: gx / n, nz: gz / n }
  }

  const sidePlan = (x: number, side: number) => planPoint(x, side * planZ(x))

  /** Pontos igualmente espaçados contornando a frente (dir = 1) ou a traseira (dir = -1). */
  function endPlan(xFrom: number, dir: number, steps: number): Plan[] {
    const dense: [number, number][] = []
    const zFrom = planZ(dir * xFrom)
    const corner = Math.min(0.75, zFrom - 0.01)
    const xCorner = planX(corner, dir)
    for (const x of range(xFrom, xCorner, 60)) dense.push([x, planZ(dir * x)])
    for (const z of range(corner, -corner, 200).slice(1)) dense.push([planX(z, dir), z])
    for (const x of range(xCorner, xFrom, 60).slice(1)) dense.push([x, -planZ(dir * x)])
    dense[0][1] = zFrom
    const lengths = [0]
    for (let i = 1; i < dense.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
    }
    const total = lengths[lengths.length - 1]
    return range(0, total, steps).map((target) => {
      const i = clamp(
        lengths.findIndex((l) => l >= target),
        1,
        dense.length - 1
      )
      const t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1])
      const x = lerp(dense[i - 1][0], dense[i][0], t)
      const z = lerp(dense[i - 1][1], dense[i][1], t)
      return planPoint(dir * x, z)
    })
  }

  function inset(y: number, top: number) {
    const d = top - y
    const shoulder = d < SHOULDER ? SHOULDER - Math.sqrt(Math.max(0, SHOULDER ** 2 - (SHOULDER - d) ** 2)) : 0
    const tuck = 0.07 * clamp((0.5 - y) / 0.3, 0, 1) ** 2
    const crease = 0.014 * Math.exp(-(((y - 0.66) / 0.07) ** 2))
    return shoulder + tuck + crease
  }

  function skin(p: Plan, y: number, offset = 0): Vec3 {
    const i = inset(y, topY(p.x, p.z)) - offset
    return [p.x - p.nx * i, y, p.z - p.nz * i]
  }

  /** Borda interna dos para-lamas, onde começam o capô, a tampa ou a cabine. */
  function innerEdge(p: Plan): [number, number] {
    const rearLimit = spec.rear === "bed" ? 0.8 : 0.71
    const limit = p.x > 0.95 ? 0.71 : p.x < CABIN_REAR ? rearLimit : 0.78
    const z = clamp(p.z, -limit, limit)
    const front = planX(z, 1) - SHOULDER - 0.05
    const back = planX(z, -1) - SHOULDER - 0.05
    return [clamp(p.x, -back, front), z]
  }

  /** Coluna vertical de um painel, da altura `y0` até dobrar por cima do ombro. */
  function column(p: Plan, y0: number, offset = 0): Vec3[] {
    const top = topY(p.x, p.z)
    const points = range(y0, top - SHOULDER, 12).map((y) => skin(p, y, offset))
    for (const a of range(0, Math.PI / 2, 7).slice(1)) {
      points.push(skin(p, top - SHOULDER + SHOULDER * Math.sin(a), offset))
    }
    const [ex, ez] = innerEdge(p)
    const last = points[points.length - 1]
    for (const t of [0.5, 1]) {
      const x = lerp(last[0], ex, t)
      const z = lerp(last[2], ez, t)
      points.push([x, topY(x, z) + offset, z])
    }
    return points
  }

  function band(plan: Plan[], y0: number, y1: number, offset = 0) {
    return grid(plan.map((p) => range(y0, y1, 10).map((y) => skin(p, y, offset))))
  }

  /** Painel lateral com o recorte da caixa de roda. */
  function sidePanel(
    side: number,
    x0: number,
    x1: number,
    bottomFront: number,
    bottomRear: number,
    axle?: number,
    offset = 0
  ) {
    const columns: Vec3[][] = []
    const add = (x: number, y: number) => columns.push(column(sidePlan(x, side), y, offset))
    if (axle === undefined) {
      range(x0, x1, 24).forEach((x) => add(x, bottomFront))
      return grid(columns)
    }
    const from = Math.min(axle + spec.archRadius, x0)
    const to = Math.max(axle - spec.archRadius, x1)
    if (x0 > from) range(x0, from, 6).forEach((x) => add(x, bottomFront))
    const a0 = Math.acos(clamp((from - axle) / spec.archRadius, -1, 1))
    const a1 = Math.acos(clamp((to - axle) / spec.archRadius, -1, 1))
    range(a0, a1, 30).forEach((a) =>
      add(axle + spec.archRadius * Math.cos(a), toDesign(spec.wheelRadius + spec.archRadius * Math.sin(a)))
    )
    if (x1 < to) range(to, x1, 6).forEach((x) => add(x, bottomRear))
    return grid(columns)
  }

  function hoodGeometry() {
    return grid(
      range(-1, 1, 56).map((u) => {
        const z = u * 0.704
        const back = 0.99 + 0.1 * (1 - u * u)
        const front = planX(z, 1) - SHOULDER - 0.056
        return range(back, front, 24).map((x): Vec3 => {
          const crease = 0.012 * Math.exp(-(((Math.abs(u) - 0.68) / 0.09) ** 2))
          return [x, topY(x, z) + crease, z]
        })
      })
    )
  }

  function deckGeometry() {
    return grid(
      range(-1, 1, 56).map((u) => {
        const z = u * 0.704
        const front = CABIN_REAR - 0.04 - 0.07 * (1 - u * u)
        const back = -(planX(z, -1) - SHOULDER - 0.056)
        return range(front, back, 10).map((x): Vec3 => [x, topY(x, z) + 0.002, z])
      })
    )
  }

  // ---------- Cabine ----------

  const pillarA = (h: number) => lerp(spec.pillarA[0], spec.pillarA[1], h)
  const pillarC = (h: number) => lerp(spec.pillarC[0], spec.pillarC[1], h)
  const roofEdge = (x: number) => spec.roof.height - 0.06 * ((x - spec.roof.middle) / spec.roof.half) ** 2

  function cabin(x: number, h: number, side: number, offset = 0): Vec3 {
    const z = lerp(0.785, 0.585, h) + 0.025 * Math.sin(Math.PI * h) + offset
    return [x, lerp(beltY(x), roofEdge(x), h), side * z]
  }

  function cabinPatch(
    side: number,
    front: (h: number) => number,
    back: (h: number) => number,
    h0: number,
    h1: number,
    offset = 0
  ) {
    return grid(
      range(0, 1, 14).map((t) => range(h0, h1, 10).map((h) => cabin(lerp(front(h), back(h), t), h, side, offset)))
    )
  }

  function screen(edge: (h: number) => number, dir: number, shrink = 0) {
    return grid(
      range(shrink, 1 - shrink, 14).map((h) =>
        range(-1 + shrink, 1 - shrink, 24).map((u): Vec3 => {
          const [x, y, z] = cabin(edge(h), h, 1)
          const bow = 1 - u * u
          return [x + dir * lerp(dir > 0 ? 0.11 : 0.07, 0.05, h) * bow, y + 0.06 * h * bow, z * u]
        })
      )
    )
  }

  function roofGeometry() {
    return grid(
      range(0, 1, 20).map((t) =>
        range(-1, 1, 24).map((u): Vec3 => {
          const bow = 1 - u * u
          const edgeX = lerp(pillarA(1), pillarC(1), t)
          return [edgeX + lerp(0.05, -0.05, t) * bow, roofEdge(edgeX) + 0.06 * bow, 0.585 * u]
        })
      )
    )
  }

  // ---------- Rodas (altura real, sem a escala da carroceria) ----------

  const wheelScale = spec.wheelRadius / 0.333
  const atWheel = (g: THREE.BufferGeometry, x: number, z: number) =>
    g.scale(wheelScale, wheelScale, 1).translate(x, spec.wheelRadius, z)

  function tireGeometry(x: number, z: number) {
    const profile = [
      [0.236, -0.095],
      [0.255, -0.108],
      [0.29, -0.112],
      [0.318, -0.102],
      [0.33, -0.082],
      [0.332, -0.03],
      [0.324, -0.028],
      [0.324, -0.018],
      [0.333, -0.016],
      [0.333, 0.016],
      [0.324, 0.018],
      [0.324, 0.028],
      [0.332, 0.03],
      [0.33, 0.082],
      [0.318, 0.102],
      [0.29, 0.112],
      [0.255, 0.108],
      [0.236, 0.095],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    return atWheel(new THREE.LatheGeometry(profile, 64).rotateX(Math.PI / 2), x, z)
  }

  function rimGeometry(x: number, z: number, side: number) {
    const barrel = new THREE.LatheGeometry(
      [
        [0.218, -0.09],
        [0.238, -0.095],
        [0.214, -0.05],
        [0.214, 0.06],
        [0.238, 0.098],
        [0.226, 0.102],
        [0.212, 0.084],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      64
    ).rotateX((side * Math.PI) / 2)
    const parts: THREE.BufferGeometry[] = [barrel]
    // Dez raios afilados, em pares, com a ponta levemente recuada.
    for (let i = 0; i < 5; i++) {
      for (const spread of [-0.2, 0.2]) {
        const spoke = new THREE.CylinderGeometry(0.011, 0.024, 0.185, 5).scale(1, 1, 0.7)
        spoke.rotateX(side * 0.09).translate(0, 0.128, side * 0.078)
        parts.push(spoke.rotateZ((i / 5) * Math.PI * 2 + spread))
      }
    }
    parts.push(cylinder(0.05, 0.03, "z", 0, 0, side * 0.076))
    return atWheel(merge(parts), x, z)
  }

  // ---------- Montagem ----------

  const pieces: Piece[] = []
  /** Peça da carroceria ou da mecânica, desenhada antes da escala vertical. */
  const add = (part: string, position: Position | undefined, anchor: Vec3, meshes: PieceMesh[]) => {
    meshes.forEach((m) => place(m.geometry))
    addReal(part, position, [anchor[0], anchor[1] * spec.scaleY + spec.lift, anchor[2]], meshes)
  }
  const addReal = (part: string, position: Position | undefined, anchor: Vec3, meshes: PieceMesh[]) => {
    pieces.push({ key: position ? `${part}:${position}` : part, part, position, anchor, meshes })
  }

  const nose = endPlan(spec.lengthFront - 0.295, 1, WRAP)
  const tail = endPlan(TAIL_START, -1, WRAP)
  const slice = (plan: Plan[], from: number, to: number) =>
    plan.slice(Math.round(from * WRAP), Math.round(to * WRAP) + 1)
  const noseX = spec.lengthFront
  const tailX = -spec.lengthRear

  // Frente
  add(
    "front",
    undefined,
    [noseX - 0.07, 0.68, 0],
    [
      {
        material: "paint",
        geometry: merge([
          grid(nose.map((p) => column(p, 0.58))),
          ...sides.map((s) => sidePanel(s.side, noseX - 0.3, 0.955, 0.58, 0.3, spec.frontAxle)),
        ]),
      },
      { material: "trim", geometry: band(slice(nose, 0.3, 0.7), 0.588, 0.69, 0.006) },
      {
        material: "darkAlloy",
        geometry: merge([
          ...[0.607, 0.635, 0.663].map((y) => band(slice(nose, 0.31, 0.69), y, y + 0.006, 0.012)),
          cylinder(0.036, 0.02, "x", noseX + 0.005, 0.64, 0),
        ]),
      },
    ]
  )
  sides.forEach((s) => {
    // endPlan começa no lado direito (+z)
    const inner = 0.285
    const [a, b] = s.side === RIGHT ? [0.015, inner] : [1 - inner, 0.985]
    add(
      "headlights",
      s.name,
      [noseX - 0.2, 0.65, s.side * 0.7],
      [
        { material: "trim", geometry: band(slice(nose, a, b), 0.602, 0.7, 0.006) },
        { material: "lamp", geometry: band(slice(nose, a + 0.015, b - 0.015), 0.678, 0.692, 0.011) },
        {
          material: "lamp",
          geometry: merge(
            [0.3, 0.52, 0.74].map((t) => {
              const at = lerp(a, b, t)
              return band(slice(nose, at - 0.018, at + 0.018), 0.622, 0.66, 0.011)
            })
          ),
        },
      ]
    )
  })
  add("hood", undefined, [1.55, 0.93, 0], [{ material: "paint", geometry: hoodGeometry() }])

  // Para-choques
  const bumper = (dir: number, position: Position) => {
    const start = dir > 0 ? spec.frontAxle + spec.archRadius + 0.012 : -spec.rearAxle + spec.archRadius + 0.012
    const wrap = endPlan(start, dir, WRAP)
    const x = dir > 0 ? noseX : tailX
    add(
      "bumpers",
      position,
      [x, 0.4, 0],
      [
        { material: "paint", geometry: band(wrap, 0.25, 0.572) },
        {
          material: "trim",
          geometry: merge([band(wrap, 0.19, 0.25), band(slice(wrap, 0.28, 0.72), 0.27, dir > 0 ? 0.42 : 0.34, 0.006)]),
        },
        { material: "alloy", geometry: box(0.012, 0.1, 0.38, x + dir * 0.008, 0.49, 0) },
      ]
    )
  }
  bumper(1, "front")
  bumper(-1, "rear")

  // Traseira e tampa
  const lampHeight: [number, number] = spec.rear === "trunk" ? [0.74, 0.83] : [0.66, 0.86]
  const lampEnd = spec.rear === "trunk" ? 0.28 : 0.2
  add(
    "rear",
    undefined,
    [tailX + 0.2, 0.75, 0.72],
    [
      {
        material: "paint",
        geometry: merge([
          ...[slice(tail, 0, 0.28), slice(tail, 0.72, 1)].map((corner) => grid(corner.map((p) => column(p, 0.58)))),
          ...sides.map((s) =>
            sidePanel(s.side, spec.rearDoorEnd - 0.008, -TAIL_START - 0.005, 0.3, 0.58, spec.rearAxle)
          ),
        ]),
      },
      {
        material: "tail",
        geometry: merge(
          [slice(tail, 0.03, lampEnd - 0.005), slice(tail, 1.005 - lampEnd, 0.97)].map((p) =>
            band(p, ...lampHeight, 0.008)
          )
        ),
      },
    ]
  )
  const lid = slice(tail, 0.28, 0.72)
  const lidPaint = [grid(lid.map((p) => column(p, 0.6, 0.004)))]
  if (spec.rear !== "bed") lidPaint.push(deckGeometry())
  add(
    "trunk",
    undefined,
    [tailX + 0.12, 0.96, 0],
    [
      { material: "paint", geometry: merge(lidPaint) },
      ...(spec.rear === "bed"
        ? [{ material: "trim" as const, geometry: box(0.02, 0.04, 0.2, tailX - 0.004, 0.86, 0) }]
        : [
            { material: "tail" as const, geometry: band(slice(tail, 0.29, 0.71), 0.788, 0.806, 0.012) },
            { material: "alloy" as const, geometry: cylinder(0.034, 0.02, "x", tailX - 0.004, 0.87, 0) },
          ]),
    ]
  )
  if (spec.rear === "bed") {
    // Paredes internas acompanham a borda de cima da caçamba.
    const start = CABIN_REAR - 0.06
    const path = [
      ...range(start, -TAIL_START, 12).map((x) => sidePlan(x, RIGHT)),
      ...tail,
      ...range(-TAIL_START, start, 12).map((x) => sidePlan(x, LEFT)),
    ].map(innerEdge)
    const wall = grid(path.map(([x, z]) => [0.62, topY(x, z)].map((y): Vec3 => [x, y, z])))
    const bedLength = start + spec.lengthRear - 0.14
    add(
      "bed",
      undefined,
      [start - bedLength / 2, 0.72, 0],
      [
        {
          material: "plastic",
          geometry: merge([
            wall,
            box(bedLength, 0.02, 1.58, start - bedLength / 2, 0.62, 0),
            box(0.03, 0.4, 1.6, start, 0.8, 0),
            ...range(-0.6, 0.6, 8).map((z) => box(bedLength - 0.1, 0.012, 0.05, start - bedLength / 2, 0.635, z)),
          ]),
        },
      ]
    )
  }

  // Laterais
  sides.forEach((s) => {
    const door = (position: Position, x0: number, x1: number, handleX: number) =>
      add(
        "doors",
        position,
        [(x0 + x1) / 2, 0.68, s.side * 0.9],
        [
          { material: "paint", geometry: sidePanel(s.side, x0, x1, 0.3, 0.3) },
          { material: "darkAlloy", geometry: rounded(0.17, 0.022, 0.024, handleX, 0.82, s.side * 0.9, 0.01) },
        ]
      )
    door(s.front, 0.947, -0.098, 0.05)
    door(s.rear, -0.106, spec.rearDoorEnd, spec.rearDoorEnd + 0.16)

    add(
      "windows",
      s.front,
      [0.3, 1.15, s.side * 0.72],
      [
        {
          material: "glass",
          geometry: cabinPatch(
            s.side,
            (h) => pillarA(h) - 0.07,
            () => -0.06,
            0.03,
            0.92
          ),
        },
      ]
    )
    add(
      "windows",
      s.rear,
      [-0.6, 1.15, s.side * 0.72],
      [
        {
          material: "glass",
          geometry: cabinPatch(
            s.side,
            () => -0.14,
            (h) => pillarC(h) + spec.pillarCWidth,
            0.03,
            0.92
          ),
        },
      ]
    )

    add(
      "mirrors",
      s.name,
      [0.68, 1.06, s.side * 0.96],
      [
        {
          material: "paint",
          geometry: rounded(0.12, 0.115, 0.2, 0.69, 1.055, s.side * 0.96, 0.05),
        },
        {
          material: "trim",
          geometry: merge([
            rounded(0.06, 0.028, 0.16, 0.71, 0.995, s.side * 0.85, 0.012),
            rounded(0.012, 0.09, 0.165, 0.629, 1.055, s.side * 0.96, 0.006),
          ]),
        },
      ]
    )

    const wheel = (position: Position, x: number) => {
      const z = s.side * 0.775
      const y = spec.wheelRadius
      addReal("tires", position, [x, y * 1.93, s.side * 0.86], [{ material: "rubber", geometry: tireGeometry(x, z) }])
      addReal(
        "wheels",
        position,
        [x, y, s.side * 0.9],
        [{ material: "darkAlloy", geometry: rimGeometry(x, z, s.side) }]
      )
      addReal(
        "brakes",
        position,
        [x - 0.12, y + 0.1, s.side * 0.8],
        [
          {
            material: "metal",
            geometry: merge([
              cylinder(0.165, 0.022, "z", x, y, z + s.side * 0.01),
              cylinder(0.07, 0.06, "z", x, y, z + s.side * 0.02),
            ]),
          },
          { material: "accent", geometry: rounded(0.075, 0.17, 0.07, x - 0.135, y, z + s.side * 0.01, 0.02) },
        ]
      )
    }
    wheel(s.front, spec.frontAxle)
    wheel(s.rear, spec.rearAxle)
  })

  // Vidros e teto
  add("windshield", undefined, [0.62, 1.2, 0], [{ material: "glass", geometry: screen(pillarA, 1, 0.02) }])
  add(
    "windows",
    "rear",
    [(spec.pillarC[0] + spec.pillarC[1]) / 2 - 0.05, 1.2, 0],
    [{ material: "glass", geometry: screen(pillarC, -1, 0.02) }]
  )
  add(
    "roof",
    undefined,
    [spec.roof.middle, 1.45, 0],
    [
      {
        material: "paint",
        geometry: merge([
          roofGeometry(),
          ...sides.flatMap((s) => [
            cabinPatch(s.side, pillarA, (h) => pillarA(h) - 0.065, 0, 1),
            cabinPatch(s.side, (h) => pillarC(h) + spec.pillarCWidth - 0.005, pillarC, 0, 1),
            cabinPatch(s.side, pillarA, pillarC, 0.925, 1),
          ]),
        ]),
      },
      {
        material: "trim",
        geometry: merge(
          sides.flatMap((s) => [
            cabinPatch(
              s.side,
              () => -0.055,
              () => -0.145,
              0,
              0.94,
              0.002
            ),
            cabinPatch(
              s.side,
              (h) => pillarA(h) - 0.055,
              (h) => pillarC(h) + spec.pillarCWidth - 0.02,
              0,
              0.035,
              0.003
            ),
            // Coluna entre a porta traseira e o vidro fixo dos carros mais longos.
            ...(spec.rearDoorEnd - CABIN_REAR > 0.9
              ? [
                  cabinPatch(
                    s.side,
                    () => spec.rearDoorEnd + 0.03,
                    () => spec.rearDoorEnd - 0.03,
                    0,
                    0.94,
                    0.002
                  ),
                ]
              : []),
          ])
        ),
      },
    ]
  )

  addMechanics()

  const inside = shellGeometry()
  place(inside)
  const trunk: Pick<CarModel, "trunkPivot" | "trunkAngle" | "trunkKeys"> =
    spec.rear === "trunk"
      ? { trunkPivot: [CABIN_REAR - 0.07, 1.03, 0], trunkAngle: -1.05, trunkKeys: ["trunk"] }
      : spec.rear === "hatch"
        ? { trunkPivot: [spec.pillarC[1], 1.41, 0], trunkAngle: -1.25, trunkKeys: ["trunk", "windows:rear"] }
        : { trunkPivot: [tailX + 0.02, 0.6, 0], trunkAngle: 1.5, trunkKeys: ["trunk"] }
  trunk.trunkPivot[1] = trunk.trunkPivot[1] * spec.scaleY + spec.lift

  return {
    pieces,
    shell: inside,
    hoodPivot: [1.0, 0.97 * spec.scaleY + spec.lift, 0],
    ...trunk,
    height: 1.445 * spec.scaleY + spec.lift,
    center: (spec.lengthFront - spec.lengthRear) / 2,
    span: spec.lengthFront + spec.lengthRear,
  }

  function addMechanics() {
    const front = spec.frontAxle
    const rear = spec.rearAxle

    // Motor
    add(
      "engine",
      undefined,
      [1.45, 0.76, 0],
      [
        {
          material: "aluminium",
          geometry: merge([
            rounded(0.36, 0.3, 0.5, 1.45, 0.5, 0, 0.03),
            rounded(0.3, 0.1, 0.52, 1.45, 0.68, 0, 0.03),
            rounded(0.3, 0.08, 0.4, 1.45, 0.33, 0, 0.03),
            ...[-0.18, -0.06, 0.06, 0.18].map((z) =>
              tube(
                [
                  [1.58, 0.68, z],
                  [1.66, 0.72, z],
                  [1.72, 0.66, z],
                  [1.7, 0.56, z],
                ],
                0.024
              )
            ),
            rounded(0.09, 0.1, 0.46, 1.71, 0.54, 0, 0.03),
          ]),
        },
        { material: "engine", geometry: rounded(0.2, 0.05, 0.48, 1.45, 0.75, 0, 0.02) },
      ]
    )
    add(
      "sparkplugs",
      undefined,
      [1.45, 0.82, 0.06],
      [
        {
          material: "copper",
          geometry: merge(
            [-0.17, -0.057, 0.057, 0.17].flatMap((z) => [
              cylinder(0.02, 0.05, "y", 1.45, 0.79, z),
              rounded(0.06, 0.025, 0.045, 1.45, 0.82, z, 0.008),
            ])
          ),
        },
      ]
    )
    add(
      "throttle",
      undefined,
      [1.72, 0.66, -0.3],
      [
        {
          material: "metal",
          geometry: merge([
            cylinder(0.05, 0.09, "z", 1.71, 0.58, -0.28),
            rounded(0.06, 0.06, 0.05, 1.77, 0.58, -0.28, 0.01),
          ]),
        },
      ]
    )
    add(
      "airfilter",
      undefined,
      [1.66, 0.78, -0.47],
      [
        {
          material: "plastic",
          geometry: merge([
            rounded(0.26, 0.13, 0.24, 1.62, 0.69, -0.46, 0.03),
            rounded(0.27, 0.03, 0.25, 1.62, 0.71, -0.46, 0.012),
            tube(
              [
                [1.7, 0.64, -0.42],
                [1.74, 0.6, -0.38],
                [1.71, 0.58, -0.32],
              ],
              0.036
            ),
          ]),
        },
      ]
    )
    add(
      "belts",
      undefined,
      [1.5, 0.58, 0.32],
      [
        {
          material: "metal",
          geometry: merge([cylinder(0.075, 0.03, "z", 1.45, 0.4, 0.29), cylinder(0.045, 0.03, "z", 1.4, 0.62, 0.29)]),
        },
        {
          material: "rubber",
          geometry: tube(
            [
              [1.37, 0.4, 0.295],
              [1.45, 0.32, 0.295],
              [1.62, 0.33, 0.295],
              [1.68, 0.42, 0.295],
              [1.67, 0.62, 0.295],
              [1.58, 0.66, 0.295],
              [1.4, 0.67, 0.295],
              [1.355, 0.61, 0.295],
            ],
            0.012,
            true
          ),
        },
      ]
    )

    // Arrefecimento
    add(
      "radiator",
      undefined,
      [1.86, 0.74, 0.2],
      [
        { material: "cooling", geometry: rounded(0.035, 0.36, 0.86, 1.86, 0.5, 0, 0.01) },
        {
          material: "plastic",
          geometry: merge([
            ...[0.32, 0.68].map((y) => rounded(0.055, 0.045, 0.88, 1.86, y, 0, 0.015)),
            ...[-0.21, 0.21].map((z) =>
              new THREE.TorusGeometry(0.15, 0.012, 8, 32).rotateY(Math.PI / 2).translate(1.83, 0.5, z)
            ),
            ...[-0.21, 0.21].flatMap((z) =>
              range(0, Math.PI, 3).map((a) =>
                new THREE.BoxGeometry(0.01, 0.28, 0.035).rotateX(a).translate(1.83, 0.5, z)
              )
            ),
          ]),
        },
      ]
    )
    add(
      "coolant",
      undefined,
      [1.16, 0.8, 0.45],
      [
        { material: "cooling", geometry: rounded(0.15, 0.14, 0.15, 1.16, 0.69, 0.45, 0.04) },
        {
          material: "rubber",
          geometry: merge([
            cylinder(0.03, 0.03, "y", 1.16, 0.775, 0.45),
            tube(
              [
                [1.2, 0.64, 0.42],
                [1.45, 0.72, 0.36],
                [1.78, 0.68, 0.34],
                [1.85, 0.66, 0.32],
              ],
              0.017
            ),
          ]),
        },
      ]
    )

    // Climatização
    add(
      "compressor",
      undefined,
      [1.64, 0.4, 0.36],
      [
        {
          material: "aluminium",
          geometry: merge([
            cylinder(0.062, 0.17, "z", 1.63, 0.39, 0.22),
            cylinder(0.055, 0.035, "z", 1.63, 0.39, 0.32),
          ]),
        },
        {
          material: "copper",
          geometry: merge([
            tube(
              [
                [1.63, 0.45, 0.2],
                [1.75, 0.6, 0.4],
                [1.9, 0.62, 0.42],
              ],
              0.01
            ),
            tube(
              [
                [1.6, 0.45, 0.2],
                [1.3, 0.56, 0.34],
                [1.02, 0.6, 0.3],
                [0.9, 0.62, 0.25],
              ],
              0.012
            ),
          ]),
        },
      ]
    )
    add(
      "condenser",
      undefined,
      [1.93, 0.6, 0.35],
      [
        {
          material: "aluminium",
          geometry: merge([
            ...range(0.35, 0.65, 11).map((y) => rounded(0.018, 0.012, 0.82, 1.92, y, 0, 0.005)),
            ...[-0.42, 0.42].map((z) => cylinder(0.016, 0.34, "y", 1.92, 0.5, z)),
          ]),
        },
      ]
    )
    add(
      "evaporator",
      undefined,
      [0.84, 0.66, 0.2],
      [
        {
          material: "plastic",
          geometry: merge([
            rounded(0.24, 0.24, 0.42, 0.82, 0.6, 0.14, 0.04),
            cylinder(0.1, 0.14, "z", 0.8, 0.58, 0.42),
          ]),
        },
      ]
    )
    add(
      "cabinfilter",
      undefined,
      [0.88, 0.76, 0.3],
      [
        {
          material: "fabric",
          geometry: merge(
            range(0, 1, 9).map((t) =>
              box(0.012, 0.035, 0.24, lerp(0.74, 0.92, t), 0.745, 0.2, t % 0.2 > 0.1 ? 0.35 : -0.35)
            )
          ),
        },
      ]
    )
    add(
      "vents",
      undefined,
      [0.6, 0.92, 0],
      [
        {
          material: "darkAlloy",
          geometry: merge(
            [-0.6, -0.1, 0.1, 0.6].flatMap((z) =>
              [0.885, 0.905, 0.925].map((y) => rounded(0.02, 0.008, 0.15, 0.625, y, z, 0.003))
            )
          ),
        },
      ]
    )

    // Elétrica
    add(
      "battery",
      undefined,
      [1.17, 0.8, -0.45],
      [
        { material: "engine", geometry: rounded(0.18, 0.17, 0.25, 1.17, 0.67, -0.45, 0.012) },
        { material: "accent", geometry: cylinder(0.014, 0.03, "y", 1.12, 0.77, -0.37) },
        { material: "metal", geometry: cylinder(0.014, 0.03, "y", 1.12, 0.77, -0.53) },
      ]
    )
    add(
      "alternator",
      undefined,
      [1.64, 0.64, 0.32],
      [
        { material: "copper", geometry: cylinder(0.058, 0.07, "z", 1.63, 0.6, 0.23) },
        {
          material: "aluminium",
          geometry: merge([
            cylinder(0.066, 0.03, "z", 1.63, 0.6, 0.18),
            cylinder(0.066, 0.02, "z", 1.63, 0.6, 0.27),
            cylinder(0.03, 0.03, "z", 1.63, 0.6, 0.295),
          ]),
        },
      ]
    )
    add(
      "starter",
      undefined,
      [1.24, 0.46, -0.16],
      [
        {
          material: "metal",
          geometry: merge([
            cylinder(0.042, 0.17, "z", 1.24, 0.42, -0.14),
            cylinder(0.024, 0.12, "z", 1.24, 0.485, -0.14),
          ]),
        },
      ]
    )
    add(
      "fusebox",
      undefined,
      [1.4, 0.8, -0.56],
      [{ material: "plastic", geometry: rounded(0.16, 0.08, 0.13, 1.37, 0.72, -0.56, 0.012) }]
    )

    // Transmissão
    add(
      "gearbox",
      undefined,
      [1.42, 0.5, -0.42],
      [
        {
          material: "aluminium",
          geometry: merge([
            new THREE.CylinderGeometry(0.17, 0.12, 0.14, 24).rotateX(Math.PI / 2).translate(1.45, 0.44, -0.33),
            rounded(0.24, 0.22, 0.2, 1.43, 0.43, -0.48, 0.05),
          ]),
        },
      ]
    )
    add(
      "driveshafts",
      undefined,
      [front, AXLE_Y + 0.05, 0.5],
      [
        {
          material: "metal",
          geometry: merge(
            sides.flatMap((s) => [
              cylinder(0.016, 0.52, "z", front, AXLE_Y, s.side * 0.46),
              ...[0.3, 0.6].map((z) =>
                new THREE.CylinderGeometry(0.028, 0.045, 0.09, 18)
                  .rotateX((s.side * Math.PI) / 2)
                  .translate(front, AXLE_Y, s.side * z)
              ),
            ])
          ),
        },
      ]
    )

    // Suspensão e direção
    sides.forEach((s) => {
      const strut = (position: Position, x: number, top: number) =>
        add(
          "shocks",
          position,
          [x, top - 0.08, s.side * 0.58],
          [
            {
              material: "engine",
              geometry: merge([
                cylinder(0.03, 0.24, "y", x, AXLE_Y + 0.12, s.side * 0.58),
                cylinder(0.055, 0.012, "y", x, AXLE_Y + 0.17, s.side * 0.58),
              ]),
            },
            {
              material: "metal",
              geometry: cylinder(0.013, top - AXLE_Y - 0.1, "y", x, (top + AXLE_Y + 0.1) / 2, s.side * 0.58),
            },
            { material: "accent", geometry: coil(x, s.side * 0.58, AXLE_Y + 0.18, top - 0.02, 0.055, 5) },
          ]
        )
      strut(s.front, front, 0.79)
      strut(s.rear, rear, 0.76)
      add(
        "mounts",
        s.name,
        [front, 0.83, s.side * 0.58],
        [
          {
            material: "rubber",
            geometry: merge([
              cylinder(0.065, 0.03, "y", front, 0.8, s.side * 0.58),
              cylinder(0.035, 0.03, "y", front, 0.825, s.side * 0.58),
            ]),
          },
        ]
      )
      add(
        "controlarms",
        s.name,
        [front - 0.05, AXLE_Y - 0.06, s.side * 0.5],
        [
          {
            material: "metal",
            geometry: merge([
              tube(
                [
                  [front, AXLE_Y - 0.09, s.side * 0.66],
                  [front - 0.04, AXLE_Y - 0.08, s.side * 0.45],
                  [front - 0.2, AXLE_Y - 0.06, s.side * 0.34],
                ],
                0.022
              ),
              tube(
                [
                  [front, AXLE_Y - 0.09, s.side * 0.66],
                  [front + 0.02, AXLE_Y - 0.08, s.side * 0.45],
                  [front + 0.06, AXLE_Y - 0.06, s.side * 0.34],
                ],
                0.022
              ),
            ]),
          },
        ]
      )
    })
    add(
      "stabilizer",
      undefined,
      [front - 0.24, AXLE_Y + 0.02, 0.2],
      [
        {
          material: "copper",
          geometry: tube(
            [
              [front - 0.05, AXLE_Y + 0.02, -0.6],
              [front - 0.2, AXLE_Y, -0.55],
              [front - 0.25, AXLE_Y - 0.02, -0.4],
              [front - 0.25, AXLE_Y - 0.02, 0.4],
              [front - 0.2, AXLE_Y, 0.55],
              [front - 0.05, AXLE_Y + 0.02, 0.6],
            ],
            0.013
          ),
        },
      ]
    )
    add(
      "steering",
      undefined,
      [front - 0.17, AXLE_Y + 0.1, -0.2],
      [
        {
          material: "metal",
          geometry: merge([
            cylinder(0.026, 0.66, "z", front - 0.17, AXLE_Y + 0.05, 0),
            ...sides.map((s) =>
              tube(
                [
                  [front - 0.17, AXLE_Y + 0.05, s.side * 0.33],
                  [front - 0.14, AXLE_Y + 0.03, s.side * 0.5],
                  [front - 0.1, AXLE_Y, s.side * 0.68],
                ],
                0.012
              )
            ),
            tube(
              [
                [front - 0.17, AXLE_Y + 0.07, -0.3],
                [0.95, 0.66, -0.34],
                [0.6, 0.93, -0.36],
              ],
              0.014
            ),
          ]),
        },
      ]
    )

    // Escapamento e combustível
    const muffler = tailX + 0.42
    add(
      "catalyst",
      undefined,
      [0.86, 0.32, 0.12],
      [
        {
          material: "copper",
          geometry: new THREE.SphereGeometry(1, 24, 14).scale(0.16, 0.055, 0.08).translate(0.82, 0.24, 0.12),
        },
      ]
    )
    add(
      "exhaust",
      undefined,
      [muffler, 0.38, 0.42],
      [
        {
          material: "alloy",
          geometry: merge([
            tube(
              [
                [1.24, 0.5, 0.12],
                [1.14, 0.32, 0.12],
                [0.98, 0.24, 0.12],
              ],
              0.028
            ),
            tube(
              [
                [0.66, 0.24, 0.12],
                [0, 0.215, 0.14],
                [rear + 0.5, 0.215, 0.3],
                [rear, 0.25, 0.4],
                [muffler + 0.2, 0.28, 0.42],
              ],
              0.024
            ),
            rounded(0.34, 0.13, 0.24, muffler, 0.29, 0.42, 0.06),
            tube(
              [
                [muffler - 0.16, 0.28, 0.46],
                [tailX + 0.12, 0.26, 0.5],
                [tailX - 0.02, 0.25, 0.5],
              ],
              0.026
            ),
          ]),
        },
      ]
    )
    add(
      "fueltank",
      undefined,
      [rear + 0.48, 0.44, -0.1],
      [{ material: "plastic", geometry: rounded(0.42, 0.17, 0.72, rear + 0.5, 0.34, -0.12, 0.06) }]
    )

    // Estrutura
    const floorEnd = tailX + 0.35
    const beam = 1.95 - floorEnd
    add(
      "chassis",
      undefined,
      [0, 0.24, 0.86],
      [
        {
          material: "metal",
          geometry: merge([
            rounded(2.0, 0.02, 1.36, -0.02, 0.265, 0, 0.008),
            ...[-0.5, 0.5].map((z) => rounded(beam, 0.07, 0.07, (1.95 + floorEnd) / 2, 0.255, z, 0.015)),
            ...[1.92, 0.7, -0.5, floorEnd + 0.1].map((x) => rounded(0.07, 0.05, 1.0, x, 0.25, 0, 0.015)),
            cylinder(0.03, 1.2, "z", rear, AXLE_Y - 0.03, 0),
          ]),
        },
        {
          material: "trim",
          geometry: merge(
            sides.map((s) =>
              band(
                range(0.972, spec.rearDoorEnd, 20).map((x) => sidePlan(x, s.side)),
                0.19,
                0.293
              )
            )
          ),
        },
      ]
    )

    // Interior
    const seat = (x: number, z: number, width: number) => [
      rounded(0.48, 0.13, width, x, 0.52, z, 0.05),
      rounded(0.12, 0.56, width, 0, 0, 0, 0.05)
        .rotateZ(0.2)
        .translate(x - 0.27, 0.8, z),
    ]
    const headrest = (x: number, z: number) => rounded(0.07, 0.14, 0.24, x - 0.36, 1.14, z, 0.03)
    add(
      "seats",
      "fl",
      [0.05, 0.66, -0.36],
      [{ material: "fabric", geometry: merge([...seat(0.1, -0.36, 0.48), headrest(0.1, -0.36)]) }]
    )
    add(
      "seats",
      "fr",
      [0.05, 0.66, 0.36],
      [{ material: "fabric", geometry: merge([...seat(0.1, 0.36, 0.48), headrest(0.1, 0.36)]) }]
    )
    const bench = spec.rear === "bed" ? -0.55 : -0.72
    add(
      "seats",
      "rear",
      [bench, 0.66, 0],
      [
        {
          material: "fabric",
          geometry: merge([...seat(bench, 0, 1.24), ...[-0.4, 0, 0.4].map((z) => headrest(bench, z))]),
        },
      ]
    )
    add(
      "dashboard",
      undefined,
      [0.72, 0.98, 0.1],
      [
        {
          material: "plastic",
          geometry: merge([rounded(0.32, 0.17, 1.34, 0.79, 0.87, 0, 0.06), rounded(0.8, 0.16, 0.2, 0.3, 0.5, 0, 0.04)]),
        },
        { material: "trim", geometry: rounded(0.02, 0.15, 0.32, 0.61, 0.99, 0, 0.008) },
      ]
    )
    add(
      "steeringwheel",
      undefined,
      [0.55, 0.98, -0.36],
      [
        {
          material: "engine",
          geometry: merge([
            new THREE.TorusGeometry(0.17, 0.016, 12, 44)
              .rotateY(Math.PI / 2)
              .rotateZ(0.35)
              .translate(0.55, 0.95, -0.36),
            rounded(0.03, 0.05, 0.3, 0, 0, 0, 0.012).rotateZ(0.35).translate(0.55, 0.95, -0.36),
          ]),
        },
      ]
    )
    const spareX = spec.rear === "bed" ? rear - 0.35 : rear - 0.28
    add(
      "spare",
      undefined,
      [spareX, 0.46, -0.1],
      [
        {
          material: "rubber",
          geometry: new THREE.TorusGeometry(0.21, 0.065, 14, 40).rotateX(Math.PI / 2).translate(spareX, 0.42, -0.12),
        },
        { material: "metal", geometry: cylinder(0.16, 0.03, "y", spareX, 0.42, -0.12) },
      ]
    )
  }

  /** Fundo escuro atrás das frestas, caixas de roda e porta-malas. Não é selecionável. */
  function shellGeometry() {
    // Cada caixa de roda acompanha a borda do para-lama e fecha no fundo, para o motor não aparecer.
    const liners = sides.flatMap((s) =>
      [spec.frontAxle, spec.rearAxle].map((axle) =>
        grid(
          range(0, Math.PI, 40).map((a) => {
            const x = axle + (spec.archRadius + 0.002) * Math.cos(a)
            const y = toDesign(spec.wheelRadius + (spec.archRadius + 0.002) * Math.sin(a))
            return [skin(sidePlan(x, s.side), y, -0.002), [x, y, s.side * 0.5], [axle, AXLE_Y, s.side * 0.5]]
          })
        )
      )
    )
    const strip = (x0: number, x1: number, y: number) =>
      sides.map((s) => sidePanel(s.side, x0, x1, y, y, undefined, -0.012))
    const cargo =
      spec.rear === "bed"
        ? []
        : [box(spec.lengthRear + spec.rearAxle, 0.02, 1.0, (tailX + spec.rearAxle) / 2 + 0.1, 0.5, 0)]
    return merge([
      ...strip(1.0, 0.88, 0.3),
      ...strip(-0.04, -0.17, 0.3),
      ...strip(spec.rearDoorEnd + 0.06, spec.rearDoorEnd - 0.05, 0.45),
      ...liners,
      ...cargo,
      box(0.03, 0.62, 1.4, 0.97, 0.6, 0),
    ])
  }
}

const cache = new Map<BodyType, CarModel>()

export function getCarModel(type: BodyType) {
  let model = cache.get(type)
  if (!model) {
    model = createModel(bodyTypes[type].spec)
    cache.set(type, model)
  }
  return model
}
