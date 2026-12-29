"use client"

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react"
import * as THREE from "three"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial, OrbitControls } from "@react-three/drei"
import type { Alert } from "@/lib/vehicle-store"
import { useI18n } from "@/lib/i18n"
import type { BodyType } from "./body-types"
import { getCarModel, type CarModel, type MaterialKind, type Piece } from "./car-geometry"
import {
  isInternal,
  partInfo,
  pieceAlertLevel,
  pieceLabel,
  type AlertLevel,
  type Position,
  type SystemId,
} from "./parts"

export interface PieceRef {
  part: string
  position?: Position
}

export interface CameraRequest {
  id: number
  type: "focus" | "reset" | "zoom" | "turn"
  part?: string
  factor?: number
  /** Ângulo da volta em torno do carro, em graus. */
  angle?: number
}

interface SceneProps {
  alerts: Alert[]
  selected: PieceRef | null
  bodyType: BodyType
  paint: string
  xray: boolean
  /** No raio-X, destaca só as peças deste sistema. */
  system: SystemId | null
  hoodOpen: boolean
  trunkOpen: boolean
  onToggleHood?: () => void
  onToggleTrunk?: () => void
  /** Avisa o ângulo atual da câmera, em graus, quando o usuário gira o carro. */
  onTurn?: (angle: number) => void
  spinning: boolean
  onSpinStop: () => void
  cameraRequest: CameraRequest | null
  onPick: (piece: PieceRef) => void
}

export const stateColors = {
  selected: "#1e9be6",
  attention: "#f0a51e",
  critical: "#e0342b",
}

const materials: Record<MaterialKind, THREE.MeshPhysicalMaterialParameters> = {
  paint: { metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.16 },
  glass: { color: "#0b1016", metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.62 },
  trim: { color: "#0b0c0e", metalness: 0.3, roughness: 0.45 },
  rubber: { color: "#141517", metalness: 0, roughness: 0.9 },
  alloy: { color: "#cfd3d8", metalness: 0.9, roughness: 0.26 },
  darkAlloy: { color: "#34373c", metalness: 0.85, roughness: 0.32 },
  metal: { color: "#7b8088", metalness: 0.7, roughness: 0.42 },
  aluminium: { color: "#a9aeb5", metalness: 0.65, roughness: 0.42 },
  copper: { color: "#b8703a", metalness: 0.7, roughness: 0.35 },
  plastic: { color: "#26292e", metalness: 0.05, roughness: 0.6 },
  fabric: { color: "#4a4743", metalness: 0, roughness: 0.95 },
  cooling: { color: "#5e93a8", metalness: 0.35, roughness: 0.4 },
  lamp: { color: "#f4f8ff", emissive: "#e6efff", emissiveIntensity: 1.1, roughness: 0.15 },
  tail: { color: "#a01218", emissive: "#c0101a", emissiveIntensity: 0.7, roughness: 0.2 },
  engine: { color: "#2b2e33", metalness: 0.3, roughness: 0.5 },
  accent: { color: "#a5312b", metalness: 0.3, roughness: 0.42 },
}

const BACKGROUND = "#0b0c0f"
const MIN_DISTANCE = 3
const MAX_DISTANCE = 13
const HOME_DIRECTION = new THREE.Vector3(4.6, 1.35, -4.4).normalize()

type Highlight = "selected" | AlertLevel | null

/** Contorno das bordas dos painéis, que desenha a carroceria no raio-X. */
const edgeCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>()
function edgesOf(geometry: THREE.BufferGeometry) {
  let edges = edgeCache.get(geometry)
  if (!edges) {
    edges = new THREE.EdgesGeometry(geometry, 28)
    edgeCache.set(geometry, edges)
  }
  return edges
}

interface PieceLook {
  highlight: Highlight
  hovered: boolean
  /** Peça em segundo plano: só o contorno fica visível. */
  ghost: boolean
  paint: string
}

function PieceMeshes({ piece, highlight, hovered, ghost, paint }: PieceLook & { piece: Piece }) {
  return (
    <>
      {piece.meshes.map((mesh, i) => {
        const base = materials[mesh.material]
        const tint = highlight ? stateColors[highlight] : null
        const isGlass = mesh.material === "glass"
        const opacity = ghost ? (tint ? 0.45 : 0.05) : isGlass ? (tint ? 0.75 : 0.62) : 1
        const color = new THREE.Color(mesh.material === "paint" ? paint : base.color)
        if (tint) color.lerp(new THREE.Color(tint), 0.85)
        const emissive = new THREE.Color(tint ?? (hovered ? "#ffffff" : (base.emissive ?? "#000000")))
        const emissiveIntensity = tint ? (hovered ? 0.5 : 0.32) : hovered ? 0.14 : (base.emissiveIntensity ?? 0)
        return (
          <group key={i}>
            <mesh geometry={mesh.geometry} userData={{ piece }} renderOrder={ghost || isGlass ? 2 : 0}>
              <meshPhysicalMaterial
                // Trocar `transparent` exige recompilar o material.
                key={String(ghost || isGlass)}
                {...base}
                color={color}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                transparent={ghost || isGlass}
                opacity={opacity}
                depthWrite={!(ghost || isGlass)}
                side={THREE.DoubleSide}
              />
            </mesh>
            {ghost && (
              <lineSegments geometry={edgesOf(mesh.geometry)} raycast={() => null}>
                <lineBasicMaterial
                  color={tint ?? "#9fb4cc"}
                  transparent
                  opacity={hovered || tint ? 0.7 : 0.2}
                  depthWrite={false}
                />
              </lineSegments>
            )}
          </group>
        )
      })}
    </>
  )
}

function Hinge({
  pivot,
  angle,
  children,
}: {
  pivot: [number, number, number]
  angle: number
  children: React.ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [angle, invalidate])
  useFrame((_, delta) => {
    if (!ref.current || ref.current.rotation.z === angle) return
    const next = THREE.MathUtils.damp(ref.current.rotation.z, angle, 7, Math.min(delta, 0.05))
    ref.current.rotation.z = Math.abs(angle - next) < 0.002 ? angle : next
    invalidate()
  })
  const [x, y, z] = pivot
  return (
    <group position={pivot} ref={ref}>
      <group position={[-x, -y, -z]}>{children}</group>
    </group>
  )
}

const SEEN_FROM_ABOVE = new Set(["engine", "cooling", "electrical", "climate"])

/** Direção de onde a peça fica visível. Em peças dos dois lados, mantém o lado atual da câmera. */
function viewDirection(piece: Piece, camera: THREE.Vector3) {
  const [x, , z] = piece.anchor
  const { system } = partInfo[piece.part]
  const side = Math.abs(z) > 0.05 ? Math.sign(z) : Math.sign(camera.z) || -1
  const above =
    piece.part === "hood" || piece.part === "bed" || (SEEN_FROM_ABOVE.has(system) && piece.part !== "headlights")
  const height = above ? 0.8 : piece.part === "roof" ? 0.75 : piece.part === "chassis" ? 0.08 : 0.32
  const forward =
    above || Math.abs(x) > 1.8 || piece.part === "windshield" || (piece.part === "windows" && piece.position === "rear")
  return new THREE.Vector3(
    Math.abs(x) < 0.1 ? 0.2 : Math.sign(x) * (forward ? 1 : 0.45),
    height,
    side * (forward ? 0.55 : 1)
  ).normalize()
}

const toDegrees = (theta: number) => (Math.round(THREE.MathUtils.radToDeg(theta)) + 360) % 360

interface CameraRigProps extends Pick<SceneProps, "onTurn" | "spinning" | "onSpinStop"> {
  request: CameraRequest | null
  model: CarModel
}

function CameraRig({ request, model, onTurn, spinning, onSpinStop }: CameraRigProps) {
  const { camera, invalidate, size } = useThree()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<THREE.Spherical | null>(null)
  const target = useMemo(() => new THREE.Vector3(model.center, model.height * 0.4, 0), [model])

  // Em telas estreitas o carro só cabe inteiro com a câmera mais longe.
  const fit = THREE.MathUtils.clamp(1.9 / (size.width / size.height), 1, 1.75)
  const home = useMemo(
    () =>
      HOME_DIRECTION.clone()
        .multiplyScalar(model.span * 1.34 * fit)
        .add(target),
    [fit, model, target]
  )

  useEffect(() => {
    goal.current = null
    camera.position.copy(home)
    controls.current?.target.copy(target)
    controls.current?.update()
    invalidate()
  }, [camera, home, target, invalidate])

  useEffect(() => {
    if (!request) return
    const offset = camera.position.clone().sub(target)
    const next = new THREE.Spherical().setFromVector3(offset)
    if (request.type === "reset") next.setFromVector3(home.clone().sub(target))
    if (request.type === "zoom") next.radius *= request.factor ?? 1
    if (request.type === "turn") {
      next.theta = THREE.MathUtils.degToRad(request.angle ?? 0)
      camera.position.setFromSpherical(next).add(target)
      goal.current = null
      controls.current?.update()
      invalidate()
      return
    }
    if (request.type === "focus") {
      const matches = model.pieces.filter((p) => p.part === request.part)
      const piece = matches.find((p) => Math.sign(p.anchor[2]) === Math.sign(camera.position.z)) ?? matches[0]
      if (!piece) return
      next.setFromVector3(viewDirection(piece, camera.position).multiplyScalar(offset.length()))
    }
    next.radius = THREE.MathUtils.clamp(next.radius, MIN_DISTANCE, MAX_DISTANCE)
    goal.current = next
    invalidate()
    // Cada pedido tem um id novo; o resto é lido no momento do pedido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  const lastAngle = useRef(0)
  useEffect(() => invalidate(), [spinning, invalidate])
  useFrame((_, delta) => {
    if (!spinning) return
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target))
    now.theta += Math.min(delta, 0.05) * 0.5
    camera.position.setFromSpherical(now).add(target)
    controls.current?.update()
    const angle = toDegrees(now.theta)
    if (Math.abs(angle - lastAngle.current) >= 3) {
      lastAngle.current = angle
      onTurn?.(angle)
    }
    invalidate()
  })

  useFrame((_, delta) => {
    if (!goal.current) return
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target))
    let turn = goal.current.theta - now.theta
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const t = 1 - Math.exp(-6 * Math.min(delta, 0.05))
    now.theta += turn * t
    now.phi += (goal.current.phi - now.phi) * t
    now.radius += (goal.current.radius - now.radius) * t
    camera.position.setFromSpherical(now).add(target)
    controls.current?.update()
    if (Math.abs(turn) + Math.abs(goal.current.phi - now.phi) + Math.abs(goal.current.radius - now.radius) < 0.005) {
      goal.current = null
      onTurn?.(toDegrees(now.theta))
    }
    invalidate()
  })

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      // A roda do mouse e o arraste vertical no celular continuam rolando a página.
      enableZoom={false}
      minPolarAngle={0.25}
      maxPolarAngle={1.52}
      onStart={() => {
        goal.current = null
        onSpinStop()
      }}
      onEnd={() => controls.current && onTurn?.(toDegrees(controls.current.getAzimuthalAngle()))}
    />
  )
}

/** Piso de estúdio com reflexo, luz ao redor do carro e a régua do giro 360. */
function Studio({ span, center }: { span: number; center: number }) {
  const glow = useMemo(() => {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 256
    const context = canvas.getContext("2d")!
    const gradient = context.createRadialGradient(128, 128, 10, 128, 128, 128)
    gradient.addColorStop(0, "rgba(150,165,195,0.34)")
    gradient.addColorStop(0.45, "rgba(120,135,165,0.13)")
    gradient.addColorStop(1, "rgba(120,135,165,0)")
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(canvas)
  }, [])
  const ticks = useMemo(() => {
    const points: number[] = []
    const radius = span * 0.6
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2
      const inner = radius - (i % 15 === 0 ? 0.16 : 0.07)
      points.push(Math.cos(a) * inner, 0, Math.sin(a) * inner, Math.cos(a) * radius, 0, Math.sin(a) * radius)
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3))
  }, [span])
  return (
    <group position={[center, 0, 0]}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.004} raycast={() => null}>
        <planeGeometry args={[60, 60]} />
        <MeshReflectorMaterial
          resolution={512}
          blur={[320, 120]}
          mixBlur={1.1}
          mixStrength={5}
          mirror={0.35}
          depthScale={0.6}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.4}
          color="#101216"
          metalness={0.4}
          roughness={0.85}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} raycast={() => null}>
        <planeGeometry args={[span * 2.3, span * 1.9]} />
        <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments geometry={ticks} position-y={0.004} raycast={() => null}>
        <lineBasicMaterial color="#8b95a5" transparent opacity={0.45} />
      </lineSegments>
    </group>
  )
}

interface Marker {
  key: string
  anchor: [number, number, number]
  level: AlertLevel
}

/** Mantém os marcadores em HTML alinhados com o ponto da peça no modelo. */
function MarkerTracker({
  markers,
  elements,
}: {
  markers: Pick<Marker, "key" | "anchor">[]
  elements: React.RefObject<Map<string, HTMLElement>>
}) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [markers, invalidate])
  useFrame(({ camera, size }) => {
    for (const marker of markers) {
      const element = elements.current.get(marker.key)
      if (!element) continue
      const point = new THREE.Vector3(...marker.anchor).project(camera)
      const x = ((point.x + 1) / 2) * size.width
      const y = ((1 - point.y) / 2) * size.height
      element.style.transform = `translate(${x}px, ${y}px)`
      element.dataset.flip = String(x > size.width - 130)
      element.style.visibility = point.z < 1 ? "visible" : "hidden"
    }
  })
  return null
}

/** Um alerta geral ganha um marcador só na peça; o de uma unidade fica nela. */
function alertMarkers(pieces: Piece[], alerts: Alert[]): Marker[] {
  const seen = new Set<string>()
  return pieces.flatMap((piece) => {
    const isFirst = !seen.has(piece.part)
    seen.add(piece.part)
    const own = alerts.filter(
      (a) => a.part === piece.part && (a.partPosition ? a.partPosition === piece.position : isFirst)
    )
    const level = pieceAlertLevel(own, piece.part, piece.position)
    return level ? [{ key: piece.key, anchor: piece.anchor, level }] : []
  })
}

interface CarProps extends Omit<SceneProps, "cameraRequest" | "bodyType" | "onTurn" | "spinning" | "onSpinStop"> {
  model: CarModel
  hovered: Piece | null
  onHover: (piece: Piece | null, event?: PointerEvent) => void
}

function Car({
  model,
  alerts,
  selected,
  paint,
  xray,
  system,
  hoodOpen,
  trunkOpen,
  onPick,
  hovered,
  onHover,
}: CarProps) {
  const { pieces } = model
  const canvas = useThree((s) => s.gl.domElement)

  useEffect(() => {
    canvas.style.cursor = hovered ? "pointer" : "grab"
  }, [canvas, hovered])

  const isSelected = (piece: Piece) =>
    selected?.part === piece.part && (!selected.position || selected.position === piece.position)

  const isGhost = (piece: Piece) => {
    if (!xray) return false
    if (isSelected(piece) && isInternal(piece.part)) return false
    return system
      ? partInfo[piece.part].system !== system
      : !isInternal(piece.part) && !["tires", "wheels"].includes(piece.part)
  }

  const pieceFrom = (event: ThreeEvent<MouseEvent>): Piece | undefined => {
    const hits = event.intersections.map((h) => h.object.userData.piece as Piece | undefined).filter((p) => !!p)
    // Com a carroceria transparente, o clique alcança o que está atrás dela.
    return hits.find((p) => !isGhost(p)) ?? hits[0]
  }

  const render = (piece: Piece) => (
    <PieceMeshes
      key={piece.key}
      piece={piece}
      highlight={isSelected(piece) ? "selected" : pieceAlertLevel(alerts, piece.part, piece.position)}
      hovered={hovered?.key === piece.key}
      ghost={isGhost(piece)}
      paint={paint}
    />
  )

  const isTrunk = (piece: Piece) => model.trunkKeys.includes(piece.key)

  return (
    <>
      <group
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta > 6) return
          const piece = pieceFrom(e)
          if (piece) onPick({ part: piece.part, position: piece.position })
        }}
        onPointerMove={(e) => {
          e.stopPropagation()
          if (e.pointerType === "touch") return
          onHover(pieceFrom(e) ?? null, e.nativeEvent)
        }}
        onPointerLeave={() => onHover(null)}
      >
        {pieces.filter((p) => p.part !== "hood" && !isTrunk(p)).map(render)}
        <Hinge pivot={model.hoodPivot} angle={hoodOpen ? 0.95 : 0}>
          {pieces.filter((p) => p.part === "hood").map(render)}
        </Hinge>
        <Hinge pivot={model.trunkPivot} angle={trunkOpen ? model.trunkAngle : 0}>
          {pieces.filter(isTrunk).map(render)}
        </Hinge>
      </group>

      {!xray && (
        <mesh geometry={model.shell} raycast={() => null}>
          <meshStandardMaterial color="#08090a" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      )}
    </>
  )
}

export default function CarScene({
  cameraRequest,
  bodyType,
  onTurn,
  spinning,
  onSpinStop,
  onToggleHood,
  onToggleTrunk,
  ...props
}: SceneProps) {
  const { t } = useI18n()
  const model = getCarModel(bodyType)
  const [hovered, setHovered] = useState<Piece | null>(null)
  const elements = useRef(new Map<string, HTMLElement>())
  const tooltip = useRef<HTMLDivElement>(null)
  const markers = useMemo(() => alertMarkers(model.pieces, props.alerts), [model, props.alerts])

  // Atalhos presos ao carro, como "Abrir capô".
  const callouts = useMemo(() => {
    const top = model.height
    return [
      {
        key: "callout:hood",
        anchor: [1.55, top * 0.68, 0] as [number, number, number],
        name: t("capô"),
        open: props.hoodOpen,
        toggle: onToggleHood,
      },
      {
        key: "callout:trunk",
        anchor: [
          model.trunkPivot[0] - (bodyType === "sedan" ? 0.3 : 0),
          bodyType === "pickup" ? top * 0.68 : top * 0.73,
          0,
        ] as [number, number, number],
        name: bodyType === "pickup" ? t("caçamba") : t("porta-malas"),
        open: props.trunkOpen,
        toggle: onToggleTrunk,
      },
    ].filter((c) => c.toggle && !props.xray)
  }, [model, bodyType, props.hoodOpen, props.trunkOpen, props.xray, onToggleHood, onToggleTrunk, t])
  const tracked = useMemo(() => [...markers, ...callouts], [markers, callouts])

  const track = (key: string) => (element: HTMLElement | null) => {
    if (!element) return
    elements.current.set(key, element)
    return () => {
      elements.current.delete(key)
    }
  }

  const handleHover = (piece: Piece | null, event?: PointerEvent) => {
    setHovered(piece)
    if (event && tooltip.current) {
      tooltip.current.style.transform = `translate(${event.offsetX}px, ${event.offsetY}px)`
    }
  }

  return (
    <div className="relative h-full overflow-hidden">
      <Canvas
        // Deixa a página rolar com arraste vertical no celular; os controles forçariam "none".
        className="[&_canvas]:touch-pan-y!"
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [6, 2, -6], fov: 27, near: 0.1, far: 80 }}
      >
        <color attach="background" args={[BACKGROUND]} />
        <fog attach="fog" args={[BACKGROUND, 9, 24]} />
        <ambientLight intensity={0.3} />
        <directionalLight position={[4, 7, -5]} intensity={1.2} />
        <directionalLight position={[-5, 4, 5]} intensity={0.6} />
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#0d0f12"]} />
          <Lightformer intensity={2.8} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 2.4, 1]} />
          <Lightformer intensity={1.7} position={[0, 2.8, -7]} scale={[13, 1, 1]} />
          <Lightformer intensity={1.7} position={[0, 2.8, 7]} rotation-y={Math.PI} scale={[13, 1, 1]} />
          <Lightformer intensity={1.3} position={[8, 2.4, 0]} rotation-y={-Math.PI / 2} scale={[7, 1, 1]} />
          <Lightformer intensity={1.3} position={[-8, 2.4, 0]} rotation-y={Math.PI / 2} scale={[7, 1, 1]} />
        </Environment>
        <Car {...props} model={model} hovered={hovered} onHover={handleHover} />
        <MarkerTracker markers={tracked} elements={elements} />
        <Studio span={model.span} center={model.center} />
        <ContactShadows
          key={bodyType}
          frames={1}
          position={[model.center, 0.003, 0]}
          scale={8}
          far={1.2}
          blur={2}
          opacity={0.85}
        />
        <CameraRig request={cameraRequest} model={model} onTurn={onTurn} spinning={spinning} onSpinStop={onSpinStop} />
      </Canvas>

      {callouts.map((callout) => (
        <div
          key={callout.key}
          ref={track(callout.key)}
          className="pointer-events-none group absolute left-0 top-0 hidden sm:block"
        >
          <div className="absolute bottom-0 left-0 h-20 border-l border-white/30 pl-2.5 group-data-[flip=true]:left-auto group-data-[flip=true]:right-0 group-data-[flip=true]:border-l-0 group-data-[flip=true]:border-r group-data-[flip=true]:pl-0 group-data-[flip=true]:pr-2.5">
            <button
              type="button"
              onClick={callout.toggle}
              className="pointer-events-auto -mt-1 whitespace-nowrap rounded-md px-1 py-0.5 text-start text-sm leading-tight text-white/60 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-ring"
            >
              {callout.open ? t("Fechar") : t("Abrir")}
              <span className="block font-semibold text-white">{callout.name}</span>
            </button>
          </div>
        </div>
      ))}
      {markers.map((marker) => (
        <div key={marker.key} ref={track(marker.key)} className="pointer-events-none absolute left-0 top-0">
          <span
            className="flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold leading-none text-white shadow-lg"
            style={{ background: stateColors[marker.level] }}
          >
            !
          </span>
        </div>
      ))}
      <div ref={tooltip} className="pointer-events-none absolute left-0 top-0 z-[2]">
        {hovered && (
          <span className="block -translate-x-1/2 -translate-y-9 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-lg">
            {t(pieceLabel(hovered.part, hovered.position))}
          </span>
        )}
      </div>
    </div>
  )
}
