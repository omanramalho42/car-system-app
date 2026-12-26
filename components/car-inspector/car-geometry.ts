import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import type { Position } from "./parts"

/*
 * Carro sedã genérico gerado por código, em metros: +x é a frente, +y é para cima
 * e +z é o lado direito. Todos os painéis são recortes da mesma superfície, por isso
 * as bordas de peças vizinhas sempre se encontram.
 */

export type MaterialKind =
  | "paint" | "glass" | "trim" | "rubber" | "alloy" | "metal" | "lamp" | "tail" | "engine" | "accent"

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

const LENGTH = 2.25
const WIDTH = 0.9
const PLAN_EXP = 4.5
const SHOULDER = 0.09
const AXLES = { front: 1.38, rear: -1.35 }
/** Divisões do contorno da frente e da traseira. */
const WRAP = 144
const WHEEL_Y = 0.33
const ARCH_RADIUS = 0.4
export const HOOD_PIVOT: Vec3 = [1.0, 0.98, 0]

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

// ---------- Superfície da carroceria ----------

const PROFILE: [number, number][] = [
  [-2.3, 0.99], [-1.7, 1.04], [-0.5, 1.0], [0.9, 0.96], [1.6, 0.89], [2.05, 0.8], [2.3, 0.72],
]
const profileCurve = new THREE.SplineCurve(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)))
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
  return WIDTH * (1 - Math.abs(x / LENGTH) ** PLAN_EXP) ** (1 / PLAN_EXP)
}

function planX(z: number) {
  return LENGTH * (1 - Math.abs(z / WIDTH) ** PLAN_EXP) ** (1 / PLAN_EXP)
}

function planPoint(x: number, z: number): Plan {
  const gx = (Math.sign(x) * Math.abs(x / LENGTH) ** (PLAN_EXP - 1)) / LENGTH
  const gz = (Math.sign(z) * Math.abs(z / WIDTH) ** (PLAN_EXP - 1)) / WIDTH
  const n = Math.hypot(gx, gz) || 1
  return { x, z, nx: gx / n, nz: gz / n }
}

const sidePlan = (x: number, side: number) => planPoint(x, side * planZ(x))

/** Pontos igualmente espaçados contornando a frente (dir = 1) ou a traseira (dir = -1). */
function endPlan(xFrom: number, dir: number, steps: number): Plan[] {
  const dense: [number, number][] = []
  const zFrom = planZ(xFrom)
  const corner = 0.75
  const xCorner = planX(corner)
  for (const x of range(xFrom, xCorner, 60)) dense.push([x, planZ(x)])
  for (const z of range(corner, -corner, 200).slice(1)) dense.push([planX(z), z])
  for (const x of range(xCorner, xFrom, 60).slice(1)) dense.push([x, -planZ(x)])
  dense[0][1] = zFrom
  const lengths = [0]
  for (let i = 1; i < dense.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
  }
  const total = lengths[lengths.length - 1]
  return range(0, total, steps).map((target) => {
    const i = clamp(lengths.findIndex((l) => l >= target), 1, dense.length - 1)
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
  const limit = p.x > 0.95 || p.x < -1.68 ? 0.71 : 0.78
  const z = clamp(p.z, -limit, limit)
  const xMax = planX(z) - SHOULDER - 0.05
  return [clamp(p.x, -xMax, xMax), z]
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
function sidePanel(side: number, x0: number, x1: number, bottomFront: number, bottomRear: number, axle?: number, offset = 0) {
  const columns: Vec3[][] = []
  const add = (x: number, y: number) => columns.push(column(sidePlan(x, side), y, offset))
  if (axle === undefined) {
    range(x0, x1, 24).forEach((x) => add(x, bottomFront))
    return grid(columns)
  }
  const from = Math.min(axle + ARCH_RADIUS, x0)
  const to = Math.max(axle - ARCH_RADIUS, x1)
  if (x0 > from) range(x0, from, 6).forEach((x) => add(x, bottomFront))
  const a0 = Math.acos(clamp((from - axle) / ARCH_RADIUS, -1, 1))
  const a1 = Math.acos(clamp((to - axle) / ARCH_RADIUS, -1, 1))
  range(a0, a1, 30).forEach((a) => add(axle + ARCH_RADIUS * Math.cos(a), WHEEL_Y + ARCH_RADIUS * Math.sin(a)))
  if (x1 < to) range(to, x1, 6).forEach((x) => add(x, bottomRear))
  return grid(columns)
}

function hoodGeometry() {
  return grid(
    range(-1, 1, 56).map((u) => {
      const z = u * 0.704
      const back = 0.99 + 0.1 * (1 - u * u)
      const front = planX(z) - SHOULDER - 0.056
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
      const front = -1.69 - 0.09 * (1 - u * u)
      const back = -(planX(z) - SHOULDER - 0.056)
      return range(front, back, 10).map((x): Vec3 => [x, topY(x, z) + 0.002, z])
    })
  )
}

// ---------- Cabine ----------

const pillarA = (h: number) => 0.93 - 0.68 * h
const pillarC = (h: number) => -1.62 + 0.62 * h
const roofEdge = (x: number) => 1.385 - 0.06 * ((x + 0.35) / 0.7) ** 2

function cabin(x: number, h: number, side: number, offset = 0): Vec3 {
  const z = lerp(0.785, 0.585, h) + 0.025 * Math.sin(Math.PI * h) + offset
  return [x, lerp(beltY(x), roofEdge(x), h), side * z]
}

function cabinPatch(side: number, front: (h: number) => number, back: (h: number) => number, h0: number, h1: number, offset = 0) {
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
        return [x + dir * lerp(0.11, 0.05, h) * bow, y + 0.06 * h * bow, z * u]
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

// ---------- Rodas ----------

function tireGeometry(x: number, z: number) {
  const profile = [
    [0.222, -0.095], [0.25, -0.108], [0.29, -0.11], [0.318, -0.1], [0.33, -0.08], [0.332, -0.03],
    [0.324, -0.028], [0.324, -0.018], [0.333, -0.016], [0.333, 0.016], [0.324, 0.018], [0.324, 0.028],
    [0.332, 0.03], [0.33, 0.08], [0.318, 0.1], [0.29, 0.11], [0.25, 0.108], [0.222, 0.095],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  return new THREE.LatheGeometry(profile, 56).rotateX(Math.PI / 2).translate(x, WHEEL_Y, z)
}

function rimGeometry(x: number, z: number, side: number) {
  const barrel = new THREE.LatheGeometry(
    [[0.205, -0.09], [0.224, -0.095], [0.2, -0.05], [0.2, 0.06], [0.224, 0.098], [0.212, 0.1], [0.2, 0.08]].map(
      ([r, y]) => new THREE.Vector2(r, y)
    ),
    56
  ).rotateX((side * Math.PI) / 2)
  const parts: THREE.BufferGeometry[] = [barrel]
  for (let i = 0; i < 5; i++) {
    for (const spread of [-0.17, 0.17]) {
      const spoke = new THREE.BoxGeometry(0.17, 0.024, 0.022).translate(0.125, 0, side * 0.075)
      parts.push(spoke.rotateZ((i / 5) * Math.PI * 2 + Math.PI / 2 + spread))
    }
  }
  parts.push(cylinder(0.052, 0.035, "z", 0, 0, side * 0.075))
  return merge(parts).translate(x, WHEEL_Y, z)
}

function brakeGeometry(x: number, z: number, side: number) {
  return merge([
    cylinder(0.155, 0.02, "z", x, WHEEL_Y, z + side * 0.02),
    cylinder(0.07, 0.05, "z", x, WHEEL_Y, z + side * 0.03),
  ])
}

// ---------- Montagem ----------

const LEFT = -1
const RIGHT = 1
const sides = [
  { side: LEFT, name: "left" as Position, front: "fl" as Position, rear: "rl" as Position },
  { side: RIGHT, name: "right" as Position, front: "fr" as Position, rear: "rr" as Position },
]

export function buildCar() {
  const pieces: Piece[] = []
  const add = (part: string, position: Position | undefined, anchor: Vec3, meshes: PieceMesh[]) =>
    pieces.push({ key: position ? `${part}:${position}` : part, part, position, anchor, meshes })

  const nose = endPlan(1.955, 1, WRAP)
  const tail = endPlan(1.955, -1, WRAP)
  const slice = (plan: Plan[], from: number, to: number) =>
    plan.slice(Math.round(from * WRAP), Math.round(to * WRAP) + 1)

  // Frente
  add("front", undefined, [2.18, 0.68, 0], [
    {
      material: "paint",
      geometry: merge([
        grid(nose.map((p) => column(p, 0.58))),
        ...sides.map((s) => sidePanel(s.side, 1.95, 0.955, 0.58, 0.3, AXLES.front)),
      ]),
    },
    { material: "trim", geometry: band(slice(nose, 0.3, 0.7), 0.588, 0.71, 0.006) },
    {
      material: "alloy",
      geometry: merge([
        ...[0.61, 0.645, 0.68].map((y) => band(slice(nose, 0.32, 0.68), y, y + 0.007, 0.012)),
        cylinder(0.042, 0.02, "x", 2.255, 0.645, 0),
      ]),
    },
  ])
  sides.forEach((s) => {
    // endPlan começa no lado direito (+z)
    const [a, b] = s.side === RIGHT ? [0.04, 0.28] : [0.72, 0.96]
    const lamp = slice(nose, a, b)
    add("headlights", s.name, [2.05, 0.65, s.side * 0.7], [
      { material: "trim", geometry: band(lamp, 0.588, 0.722, 0.006) },
      { material: "lamp", geometry: band(slice(nose, a + 0.02, b - 0.02), 0.602, 0.668, 0.011) },
      { material: "alloy", geometry: band(slice(nose, a + 0.02, b - 0.02), 0.69, 0.706, 0.011) },
    ])
  })
  add("hood", undefined, [1.55, 0.95, 0], [{ material: "paint", geometry: hoodGeometry() }])

  // Para-choques
  const bumper = (dir: number, position: Position) => {
    const wrap = endPlan(1.79, dir, WRAP)
    add("bumpers", position, [dir * 2.24, 0.4, 0], [
      { material: "paint", geometry: band(wrap, 0.2, 0.572) },
      { material: "trim", geometry: band(slice(wrap, 0.3, 0.7), 0.24, dir > 0 ? 0.42 : 0.33, 0.006) },
      { material: "alloy", geometry: box(0.012, 0.1, 0.38, dir * 2.258, 0.49, 0) },
    ])
  }
  bumper(1, "front")
  bumper(-1, "rear")

  // Traseira e porta-malas
  add("rear", undefined, [-2.05, 0.75, 0.72], [
    {
      material: "paint",
      geometry: merge([
        grid(tail.map((p) => column(p, 0.58))),
        ...sides.map((s) => sidePanel(s.side, -0.95, -1.95, 0.3, 0.58, AXLES.rear)),
      ]),
    },
    {
      material: "tail",
      geometry: merge([band(slice(tail, 0.03, 0.27), 0.7, 0.83, 0.008), band(slice(tail, 0.73, 0.97), 0.7, 0.83, 0.008)]),
    },
  ])
  const lid = slice(tail, 0.28, 0.72)
  add("trunk", undefined, [-2.1, 0.98, 0], [
    {
      material: "paint",
      geometry: merge([deckGeometry(), grid(lid.map((p) => column(p, 0.6, 0.006)))]),
    },
    { material: "tail", geometry: band(slice(tail, 0.29, 0.71), 0.775, 0.8, 0.014) },
    { material: "alloy", geometry: cylinder(0.036, 0.02, "x", -2.255, 0.86, 0) },
  ])

  // Laterais
  sides.forEach((s) => {
    const door = (position: Position, x0: number, x1: number, handleX: number) =>
      add("doors", position, [(x0 + x1) / 2, 0.68, s.side * 0.9], [
        { material: "paint", geometry: sidePanel(s.side, x0, x1, 0.3, 0.3) },
        { material: "alloy", geometry: box(0.16, 0.02, 0.022, handleX, 0.82, s.side * 0.905) },
      ])
    door(s.front, 0.947, -0.098, 0.05)
    door(s.rear, -0.106, -0.942, -0.78)

    add("windows", s.front, [0.3, 1.15, s.side * 0.72], [
      { material: "glass", geometry: cabinPatch(s.side, (h) => pillarA(h) - 0.075, () => -0.06, 0.03, 0.9) },
    ])
    add("windows", s.rear, [-0.6, 1.15, s.side * 0.72], [
      { material: "glass", geometry: cabinPatch(s.side, () => -0.14, (h) => pillarC(h) + 0.24, 0.03, 0.9) },
    ])

    add("mirrors", s.name, [0.68, 1.06, s.side * 0.96], [
      {
        material: "paint",
        geometry: new THREE.SphereGeometry(1, 28, 18).scale(0.075, 0.07, 0.11).translate(0.68, 1.06, s.side * 0.95),
      },
      {
        material: "trim",
        geometry: merge([
          box(0.05, 0.03, 0.14, 0.7, 1.0, s.side * 0.84),
          new THREE.SphereGeometry(1, 24, 14).scale(0.03, 0.055, 0.092).translate(0.622, 1.06, s.side * 0.95),
        ]),
      },
    ])

    const wheel = (position: Position, x: number) => {
      const z = s.side * 0.775
      add("tires", position, [x, 0.64, s.side * 0.86], [{ material: "rubber", geometry: tireGeometry(x, z) }])
      add("wheels", position, [x, 0.33, s.side * 0.9], [
        { material: "alloy", geometry: rimGeometry(x, z, s.side) },
        { material: "metal", geometry: brakeGeometry(x, z, s.side) },
        { material: "accent", geometry: box(0.07, 0.15, 0.05, x - 0.125, WHEEL_Y, z + s.side * 0.025) },
      ])
    }
    wheel(s.front, AXLES.front)
    wheel(s.rear, AXLES.rear)
  })

  // Cabine
  add("windshield", undefined, [0.68, 1.18, 0], [{ material: "glass", geometry: screen(pillarA, 1, 0.02) }])
  add("windows", "rear", [-1.4, 1.2, 0], [{ material: "glass", geometry: screen(pillarC, -1, 0.02) }])
  add("roof", undefined, [-0.35, 1.45, 0], [
    {
      material: "paint",
      geometry: merge([
        roofGeometry(),
        ...sides.flatMap((s) => [
          cabinPatch(s.side, pillarA, (h) => pillarA(h) - 0.07, 0, 1),
          cabinPatch(s.side, (h) => pillarC(h) + 0.235, pillarC, 0, 1),
          cabinPatch(s.side, pillarA, pillarC, 0.905, 1),
        ]),
      ]),
    },
    {
      material: "trim",
      geometry: merge(
        sides.flatMap((s) => [
          cabinPatch(s.side, () => -0.055, () => -0.145, 0, 0.92, 0.002),
          cabinPatch(s.side, (h) => pillarA(h) - 0.06, (h) => pillarC(h) + 0.22, 0, 0.035, 0.003),
        ])
      ),
    },
  ])

  // Mecânica
  add("engine", undefined, [1.5, 0.86, 0], [
    {
      material: "engine",
      geometry: merge([
        box(0.42, 0.34, 0.56, 1.5, 0.52, 0),
        cylinder(0.05, 0.1, "z", 1.4, 0.62, 0.33),
        cylinder(0.08, 0.08, "z", 1.5, 0.46, 0.33),
        box(0.05, 0.36, 0.95, 1.98, 0.5, 0),
        ...[-0.2, -0.07, 0.07, 0.2].map((z) => cylinder(0.028, 0.24, "x", 1.77, 0.66, z)),
      ]),
    },
    {
      material: "accent",
      geometry: merge([box(0.3, 0.07, 0.5, 1.48, 0.73, 0), box(0.17, 0.16, 0.24, 1.13, 0.68, -0.34)]),
    },
    {
      material: "alloy",
      geometry: merge([
        ...[-0.17, -0.055, 0.055, 0.17].map((z) => cylinder(0.022, 0.03, "y", 1.48, 0.78, z)),
        cylinder(0.075, 0.13, "y", 1.14, 0.7, 0.36),
        cylinder(0.03, 0.02, "y", 1.38, 0.775, 0),
      ]),
    },
  ])
  add("chassis", undefined, [0, 0.24, 0.86], [
    {
      material: "metal",
      geometry: merge([
        box(2.3, 0.03, 1.4, 0, 0.24, 0),
        ...[-0.42, 0.42].map((z) => box(3.9, 0.08, 0.08, 0, 0.25, z)),
        ...[AXLES.front, AXLES.rear].map((x) => cylinder(0.035, 1.42, "z", x, 0.33, 0)),
        ...[-1.95, -0.6, 0.6, 1.95].map((x) => box(0.08, 0.06, 0.9, x, 0.25, 0)),
        cylinder(0.03, 2.4, "x", -0.95, 0.2, 0.2),
        cylinder(0.08, 0.4, "x", -1.8, 0.24, 0.3),
      ]),
    },
    {
      material: "trim",
      geometry: merge(sides.map((s) => band(range(0.972, -0.942, 20).map((x) => sidePlan(x, s.side)), 0.19, 0.293))),
    },
  ])

  return pieces
}

/** Fundo escuro atrás das frestas, caixas de roda e interior. Não é selecionável. */
export function buildInterior() {
  const liners = sides.flatMap((s) =>
    [AXLES.front, AXLES.rear].map((x) =>
      new THREE.CylinderGeometry(0.403, 0.403, 0.364, 48, 1, true, -Math.PI / 2, Math.PI)
        .rotateX(-Math.PI / 2)
        .translate(x, WHEEL_Y, s.side * 0.68)
    )
  )
  const seat = (x: number, z: number, width: number) => [
    box(0.48, 0.14, width, x, 0.55, z),
    box(0.13, 0.6, width, x - 0.29, 0.83, z, 0.2),
    box(0.08, 0.15, Math.min(width, 0.26), x - 0.37, 1.17, z, 0.15),
  ]
  const shell = merge([
    ...sides.map((s) => sidePanel(s.side, 0.96, 0.94, 0.3, 0.3, undefined, -0.012)),
    ...sides.map((s) => sidePanel(s.side, -0.08, -0.13, 0.3, 0.3, undefined, -0.012)),
    ...sides.map((s) => sidePanel(s.side, -0.93, -0.955, 0.45, 0.45, undefined, -0.012)),
    ...liners,
    box(0.03, 0.62, 1.4, 0.97, 0.6, 0),
    box(0.03, 0.62, 1.4, -1.62, 0.68, 0),
  ])
  const cabinParts = merge([
    ...seat(0.1, -0.36, 0.5),
    ...seat(0.1, 0.36, 0.5),
    ...seat(-0.78, 0, 1.25),
    box(0.34, 0.2, 1.36, 0.8, 0.86, 0),
    box(0.9, 0.2, 0.18, 0.25, 0.5, 0),
    new THREE.TorusGeometry(0.17, 0.016, 10, 36).rotateY(Math.PI / 2).rotateZ(0.35).translate(0.54, 0.96, -0.36),
  ])
  return { shell, cabinParts }
}
