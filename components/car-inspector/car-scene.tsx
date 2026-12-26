"use client"

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react"
import * as THREE from "three"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei"
import type { Alert } from "@/lib/vehicle-store"
import { HOOD_PIVOT, buildCar, buildInterior, type MaterialKind, type Piece } from "./car-geometry"
import { pieceAlertLevel, pieceLabel, type AlertLevel, type Position } from "./parts"

export interface PieceRef {
  part: string
  position?: Position
}

export interface CameraRequest {
  id: number
  type: "focus" | "reset" | "zoom"
  part?: string
  factor?: number
}

interface SceneProps {
  alerts: Alert[]
  selected: PieceRef | null
  xray: boolean
  hoodOpen: boolean
  cameraRequest: CameraRequest | null
  onPick: (piece: PieceRef) => void
}

export const stateColors = {
  selected: "#1e9be6",
  attention: "#f0a51e",
  critical: "#e0342b",
}

const materials: Record<MaterialKind, THREE.MeshPhysicalMaterialParameters> = {
  paint: { color: "#aab0b8", metalness: 0.45, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08 },
  glass: { color: "#16202a", metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.55 },
  trim: { color: "#0d0e10", metalness: 0.2, roughness: 0.5 },
  rubber: { color: "#17181a", metalness: 0, roughness: 0.88 },
  alloy: { color: "#cfd3d8", metalness: 0.9, roughness: 0.26 },
  metal: { color: "#4a4e55", metalness: 0.35, roughness: 0.6 },
  lamp: { color: "#f4f8ff", emissive: "#dfeaff", emissiveIntensity: 0.7, roughness: 0.15 },
  tail: { color: "#8d0f14", emissive: "#6d0508", emissiveIntensity: 0.6, roughness: 0.2 },
  engine: { color: "#50555c", metalness: 0.6, roughness: 0.5 },
  accent: { color: "#8c2a26", metalness: 0.3, roughness: 0.45 },
}

const MECHANICAL = new Set(["engine", "chassis", "tires", "wheels"])
const HOME = new THREE.Vector3(4.5, 1.75, -4.3)
const TARGET = new THREE.Vector3(0, 0.58, 0)
const MIN_DISTANCE = 3.4
const MAX_DISTANCE = 11

type Highlight = "selected" | AlertLevel | null

function PieceMeshes({ piece, highlight, hovered, xray }: { piece: Piece; highlight: Highlight; hovered: boolean; xray: boolean }) {
  const ghost = xray && !MECHANICAL.has(piece.part)
  return (
    <>
      {piece.meshes.map((mesh, i) => {
        const base = materials[mesh.material]
        const tint = highlight ? stateColors[highlight] : null
        const isGlass = mesh.material === "glass"
        const opacity = ghost ? (tint ? 0.5 : 0.14) : isGlass ? (tint ? 0.75 : 0.55) : 1
        const color = new THREE.Color(base.color)
        if (tint) color.lerp(new THREE.Color(tint), 0.85)
        const emissive = new THREE.Color(tint ?? (hovered ? "#ffffff" : (base.emissive ?? "#000000")))
        const emissiveIntensity = tint ? (hovered ? 0.5 : 0.32) : hovered ? 0.14 : (base.emissiveIntensity ?? 0)
        return (
          <mesh key={i} geometry={mesh.geometry} userData={{ piece }} renderOrder={ghost || isGlass ? 2 : 0}>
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
        )
      })}
    </>
  )
}

function HoodHinge({ open, children }: { open: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [open, invalidate])
  useFrame((_, delta) => {
    if (!ref.current) return
    const goal = open ? 0.95 : 0
    const current = ref.current.rotation.z
    if (Math.abs(goal - current) < 0.002) {
      ref.current.rotation.z = goal
      return
    }
    ref.current.rotation.z = THREE.MathUtils.damp(current, goal, 7, Math.min(delta, 0.05))
    invalidate()
  })
  const [x, y, z] = HOOD_PIVOT
  return (
    <group position={HOOD_PIVOT} ref={ref}>
      <group position={[-x, -y, -z]}>{children}</group>
    </group>
  )
}

/** Direção de onde a peça fica visível. Em peças dos dois lados, mantém o lado atual da câmera. */
function viewDirection(piece: Piece, camera: THREE.Vector3) {
  const [x, , z] = piece.anchor
  const side = Math.abs(z) > 0.05 ? Math.sign(z) : Math.sign(camera.z) || -1
  const height = piece.part === "engine" || piece.part === "hood" ? 0.85 : piece.part === "roof" ? 0.75 : piece.part === "chassis" ? 0.08 : 0.32
  const forward = Math.abs(x) > 1.9 || ["hood", "engine", "windshield"].includes(piece.part) || (piece.part === "windows" && piece.position === "rear")
  return new THREE.Vector3(x === 0 ? 0.2 : Math.sign(x) * (forward ? 1 : 0.45), height, side * (forward ? 0.55 : 1)).normalize()
}

function CameraRig({ request, pieces }: { request: CameraRequest | null; pieces: Piece[] }) {
  const { camera, invalidate, size } = useThree()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<THREE.Spherical | null>(null)

  // Em telas estreitas o carro só cabe inteiro com a câmera mais longe.
  const fit = THREE.MathUtils.clamp(1.75 / (size.width / size.height), 1, 1.55)
  const home = useMemo(() => HOME.clone().multiplyScalar(fit), [fit])

  useEffect(() => {
    camera.position.copy(home)
    controls.current?.update()
    invalidate()
  }, [camera, home, invalidate])

  useEffect(() => {
    if (!request) return
    const offset = camera.position.clone().sub(TARGET)
    if (request.type === "reset") offset.copy(home).sub(TARGET)
    if (request.type === "zoom") offset.multiplyScalar(request.factor ?? 1)
    if (request.type === "focus") {
      const matches = pieces.filter((p) => p.part === request.part)
      const piece = matches.find((p) => Math.sign(p.anchor[2]) === Math.sign(camera.position.z)) ?? matches[0]
      if (!piece) return
      offset.copy(viewDirection(piece, camera.position).multiplyScalar(offset.length()))
    }
    offset.clampLength(MIN_DISTANCE, MAX_DISTANCE)
    goal.current = new THREE.Spherical().setFromVector3(offset)
    invalidate()
    // Cada pedido tem um id novo; o resto é lido no momento do pedido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  useFrame((_, delta) => {
    if (!goal.current) return
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(TARGET))
    let turn = goal.current.theta - now.theta
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const t = 1 - Math.exp(-6 * Math.min(delta, 0.05))
    now.theta += turn * t
    now.phi += (goal.current.phi - now.phi) * t
    now.radius += (goal.current.radius - now.radius) * t
    camera.position.setFromSpherical(now).add(TARGET)
    controls.current?.update()
    if (Math.abs(turn) + Math.abs(goal.current.phi - now.phi) + Math.abs(goal.current.radius - now.radius) < 0.005) {
      goal.current = null
    }
    invalidate()
  })

  return (
    <OrbitControls
      ref={controls}
      target={TARGET}
      enablePan={false}
      // A roda do mouse e o arraste vertical no celular continuam rolando a página.
      enableZoom={false}
      minPolarAngle={0.25}
      maxPolarAngle={1.54}
      onStart={() => (goal.current = null)}
    />
  )
}

interface Marker {
  key: string
  anchor: [number, number, number]
  level: AlertLevel
}

/** Mantém os marcadores em HTML alinhados com o ponto da peça no modelo. */
function MarkerTracker({ markers, elements }: { markers: Marker[]; elements: React.RefObject<Map<string, HTMLElement>> }) {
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
    const own = alerts.filter((a) => a.part === piece.part && (a.partPosition ? a.partPosition === piece.position : isFirst))
    const level = pieceAlertLevel(own, piece.part, piece.position)
    return level ? [{ key: piece.key, anchor: piece.anchor, level }] : []
  })
}

interface CarProps extends Omit<SceneProps, "cameraRequest"> {
  pieces: Piece[]
  hovered: Piece | null
  onHover: (piece: Piece | null, event?: PointerEvent) => void
}

function Car({ pieces, alerts, selected, xray, hoodOpen, onPick, hovered, onHover }: CarProps) {
  const interior = useMemo(buildInterior, [])
  const canvas = useThree((s) => s.gl.domElement)

  useEffect(() => {
    canvas.style.cursor = hovered ? "pointer" : "grab"
  }, [canvas, hovered])

  const pieceFrom = (event: ThreeEvent<MouseEvent>): Piece | undefined => {
    const hits = event.intersections.map((h) => h.object.userData.piece as Piece | undefined).filter((p) => !!p)
    // No raio-X a carroceria está transparente, então o clique alcança a mecânica.
    return (xray && hits.find((p) => MECHANICAL.has(p.part))) || hits[0]
  }

  const render = (piece: Piece) => {
    const isSelected = selected?.part === piece.part && (!selected.position || selected.position === piece.position)
    return (
      <PieceMeshes
        key={piece.key}
        piece={piece}
        highlight={isSelected ? "selected" : pieceAlertLevel(alerts, piece.part, piece.position)}
        hovered={hovered?.key === piece.key}
        xray={xray}
      />
    )
  }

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
        {pieces.filter((p) => p.part !== "hood").map(render)}
        <HoodHinge open={hoodOpen}>{pieces.filter((p) => p.part === "hood").map(render)}</HoodHinge>
      </group>

      {!xray && (
        <mesh geometry={interior.shell} raycast={() => null}>
          <meshStandardMaterial color="#08090a" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={interior.cabinParts} raycast={() => null}>
        <meshStandardMaterial color="#2b2d31" roughness={0.9} transparent={xray} opacity={xray ? 0.25 : 1} />
      </mesh>
    </>
  )
}

export default function CarScene({ cameraRequest, ...props }: SceneProps) {
  const pieces = useMemo(buildCar, [])
  const [hovered, setHovered] = useState<Piece | null>(null)
  const elements = useRef(new Map<string, HTMLElement>())
  const tooltip = useRef<HTMLDivElement>(null)
  const markers = useMemo(() => alertMarkers(pieces, props.alerts), [pieces, props.alerts])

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
        camera={{ position: HOME.toArray(), fov: 30, near: 0.1, far: 60 }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 7, -5]} intensity={1.3} />
        <directionalLight position={[-5, 4, 5]} intensity={0.6} />
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#15171a"]} />
          <Lightformer intensity={2.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[9, 3, 1]} />
          <Lightformer intensity={1.5} position={[0, 2.5, -7]} scale={[12, 1.6, 1]} />
          <Lightformer intensity={1.5} position={[0, 2.5, 7]} rotation-y={Math.PI} scale={[12, 1.6, 1]} />
          <Lightformer intensity={1.2} position={[8, 2, 0]} rotation-y={-Math.PI / 2} scale={[6, 1.6, 1]} />
          <Lightformer intensity={1.2} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 1.6, 1]} />
        </Environment>
        <Car {...props} pieces={pieces} hovered={hovered} onHover={handleHover} />
        <MarkerTracker markers={markers} elements={elements} />
        <ContactShadows frames={1} position={[0, 0.001, 0]} scale={7} far={1.2} blur={2.2} opacity={0.75} />
        <CameraRig request={cameraRequest} pieces={pieces} />
      </Canvas>
      {markers.map((marker) => (
        <div
          key={marker.key}
          ref={(element) => {
            if (!element) return
            elements.current.set(marker.key, element)
            return () => {
              elements.current.delete(marker.key)
            }
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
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
            {pieceLabel(hovered.part, hovered.position)}
          </span>
        )}
      </div>
    </div>
  )
}
