"use client"

import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei"
import { useMotionValueEvent, type MotionValue } from "motion/react"
import { getCarModel, type MaterialKind, type Piece } from "@/components/car-inspector/car-geometry"
import { isInternal } from "@/components/car-inspector/parts"

export interface StageProps {
  /** Posição no filme: 0 é a abertura e cada inteiro é uma cena. */
  film: MotionValue<number>
  /** Cena final, de 0 a 1. Acima de zero, a câmera vai para trás do carro. */
  finale: MotionValue<number>
  play: boolean
  reducedMotion: boolean
  rtl: boolean
  /** Etiquetas em HTML presas a peças do carro. */
  callouts: React.RefObject<Record<"tire" | "engine", HTMLElement | null>>
}

interface Pose {
  position: [number, number, number]
  target: [number, number, number]
  /** Quanto o carro sai do centro para dar lugar ao texto: lado no computador, altura no celular. */
  aside: number
  xray: number
  hood: number
  alert: number
  engine: number
  ambience: number
}

const FILM: Pose[] = [
  { position: [6.5, 0.8, -3.9], target: [0.35, 0.62, 0], aside: 0.17, xray: 0, hood: 0, alert: 0, engine: 0, ambience: 0.75 },
  { position: [-0.8, 1.05, -11.2], target: [0, 0.62, 0], aside: 0.2, xray: 0, hood: 0, alert: 0, engine: 0, ambience: 1.1 },
  { position: [3.6, 0.85, -4.9], target: [0.95, 0.52, -0.5], aside: 0.25, xray: 0, hood: 0, alert: 1, engine: 0, ambience: 0.7 },
  { position: [5.0, 2.7, -4.9], target: [0.5, 0.55, 0], aside: 0.19, xray: 1, hood: 1, alert: 0, engine: 1, ambience: 0.9 },
]

const REAR: Pose = {
  position: [-7.2, 1.15, -3.1], target: [0, 0.7, 0], aside: 0.15, xray: 0, hood: 0, alert: 0, engine: 0, ambience: 0.6,
}

const ANCHORS = { tire: new THREE.Vector3(1.38, 0.66, -0.88), engine: new THREE.Vector3(1.48, 0.8, 0) }
const LAMPS: [number, number, number][] = [[2.17, 0.635, -0.58], [2.17, 0.635, 0.58]]
const TAILS: [number, number, number][] = [[-2.2, 0.765, -0.6], [-2.2, 0.765, 0.6]]
const WHEEL_Y = 0.34
/** Peças que acendem em azul na cena do raio-X. */
const ENGINE = new Set(["engine", "sparkplugs", "throttle"])
const CABIN = new Set(["seats", "dashboard", "steeringwheel", "vents"])

function groupOf({ part, position }: Piece) {
  if (part === "tires" && position === "fl") return "alert"
  if (ENGINE.has(part)) return "engine"
  if (CABIN.has(part)) return "cabin"
  if (["tires", "wheels", "brakes", "chassis"].includes(part)) return "underbody"
  return isInternal(part) ? "inner" : "body"
}

const attention = new THREE.Color("#f0a51e")
const inspection = new THREE.Color("#1e9be6")

const finishes: Record<MaterialKind, THREE.MeshPhysicalMaterialParameters> = {
  paint: { color: "#5b6675", metalness: 0.7, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05 },
  glass: { color: "#07090c", metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.8, depthWrite: false },
  trim: { color: "#08090a", metalness: 0.2, roughness: 0.45 },
  rubber: { color: "#101113", roughness: 0.85 },
  alloy: { color: "#b9bec6", metalness: 0.95, roughness: 0.25 },
  darkAlloy: { color: "#4b5058", metalness: 0.9, roughness: 0.28 },
  metal: { color: "#7b8088", metalness: 0.7, roughness: 0.42 },
  aluminium: { color: "#a9aeb5", metalness: 0.65, roughness: 0.42 },
  copper: { color: "#b8703a", metalness: 0.7, roughness: 0.35 },
  plastic: { color: "#26292e", metalness: 0.05, roughness: 0.6 },
  fabric: { color: "#2c2b2a", metalness: 0, roughness: 0.95 },
  cooling: { color: "#5e93a8", metalness: 0.35, roughness: 0.4 },
  lamp: { color: "#dfe8f5", emissive: "#e9f1ff", emissiveIntensity: 0, roughness: 0.15 },
  tail: { color: "#5a0a0e", emissive: "#ff0808", emissiveIntensity: 0.15, roughness: 0.2 },
  engine: { color: "#3a3e45", metalness: 0.4, roughness: 0.45 },
  accent: { color: "#a3352f", metalness: 0.3, roughness: 0.45 },
}

const mix = THREE.MathUtils.lerp
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

function poseAt(film: number): Pose {
  const at = THREE.MathUtils.clamp(film, 0, FILM.length - 1)
  const index = Math.min(Math.floor(at), FILM.length - 2)
  const t = ease(at - index)
  const [a, b] = [FILM[index], FILM[index + 1]]
  const point = (key: "position" | "target") => a[key].map((v, i) => mix(v, b[key][i], t)) as Pose["position"]
  const value = (key: "aside" | "xray" | "hood" | "alert" | "engine" | "ambience") => mix(a[key], b[key], t)
  return {
    position: point("position"),
    target: point("target"),
    aside: value("aside"),
    xray: value("xray"),
    hood: value("hood"),
    alert: value("alert"),
    engine: value("engine"),
    ambience: value("ambience"),
  }
}

/** Farol ligando: um clarão curto, uma falha e então a luz cheia. */
function ignition(seconds: number) {
  if (seconds < 0.55) return 0
  if (seconds < 0.63) return 0.7
  if (seconds < 0.78) return 0.08
  return Math.min(1, 0.3 + (seconds - 0.78) * 1.1)
}

function glowTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 128
  const context = canvas.getContext("2d")!
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, "rgba(255,255,255,1)")
  gradient.addColorStop(0.12, "rgba(255,255,255,.55)")
  gradient.addColorStop(0.4, "rgba(255,255,255,.1)")
  gradient.addColorStop(1, "rgba(255,255,255,0)")
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

/** Facho de luz no ar: um cone que some com a distância e nas bordas. */
function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 0 } },
    vertexShader: `
      varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        vAlong = uv.y;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vView = normalize(-view.xyz);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float power; varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vView))), 2.0);
        gl_FragColor = vec4(vec3(.86, .92, 1.0), pow(vAlong, 2.6) * smoothstep(1.0, 0.9, vAlong) * edge * power * .2);
      }`,
  })
}

function useCar() {
  return useMemo(() => {
    const make = (kind: MaterialKind) => new THREE.MeshPhysicalMaterial({ ...finishes[kind], side: THREE.DoubleSide })
    const cache = new Map<string, THREE.MeshPhysicalMaterial>()
    const shared = (group: string, kind: MaterialKind) => {
      const key = `${group}:${kind}`
      if (!cache.has(key)) cache.set(key, make(kind))
      return cache.get(key)!
    }
    // O modelo fica em cache e é usado em outras telas: não altere nem descarte as geometrias.
    const model = getCarModel("sedan")
    const pieces = model.pieces.map((piece) => {
      const group = groupOf(piece)
      const meshes = piece.meshes.map((m) => ({
        ...m,
        look: shared(group, m.material),
        // No raio-X, a lataria vira um desenho de linhas em volta da mecânica.
        edges: group === "body" ? new THREE.EdgesGeometry(m.geometry, 24) : null,
      }))
      return { piece, meshes }
    })
    const inGroup = (group: string) => [...cache].filter(([key]) => key.startsWith(`${group}:`)).map(([, m]) => m)
    return {
      pieces,
      model,
      shell: new THREE.MeshStandardMaterial({ color: "#050506", roughness: 1, side: THREE.DoubleSide }),
      lines: new THREE.LineBasicMaterial({ color: "#a9c4e6", transparent: true, opacity: 0, depthWrite: false }),
      body: inGroup("body"),
      cabin: inGroup("cabin"),
      engine: inGroup("engine"),
      inner: inGroup("inner"),
      tire: shared("alert", "rubber"),
      lamp: shared("body", "lamp"),
      tail: shared("body", "tail"),
      dispose() {
        cache.forEach((m) => m.dispose())
        this.shell.dispose()
        this.lines.dispose()
        pieces.forEach((p) => p.meshes.forEach((m) => m.edges?.dispose()))
      },
    }
  }, [])
}

function fade(material: THREE.Material, amount: number, solid: number, ghost: number) {
  const transparent = amount > 0.01 || solid < 1
  if (material.transparent !== transparent) {
    material.transparent = transparent
    material.depthWrite = !transparent
    material.needsUpdate = true
  }
  material.opacity = mix(solid, ghost, amount)
}

function Film({ film, finale, play, reducedMotion, rtl, callouts }: StageProps) {
  const car = useCar()
  const { invalidate, scene, size, gl } = useThree()
  const body = useRef<THREE.Group>(null)
  const hood = useRef<THREE.Group>(null)
  const wheels = useRef(new Map<string, THREE.Group>())
  const sprites = useRef<THREE.Group>(null)
  const tailSprites = useRef<THREE.Group>(null)
  const headlight = useRef<THREE.SpotLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const alertLight = useRef<THREE.PointLight>(null)
  const tailLight = useRef<THREE.PointLight>(null)
  const beam = useMemo(beamMaterial, [])
  const glow = useMemo(glowTexture, [])
  // O alvo do farol precisa estar na cena para acompanhar o carro.
  const aim = useMemo(() => {
    const object = new THREE.Object3D()
    object.position.set(9, -0.6, 0)
    return object
  }, [])
  const pointer = useRef({ x: 0, y: 0 })
  const now = useRef({ film: film.get(), finale: 0, x: 0, y: 0, lit: 0 })

  useMotionValueEvent(film, "change", () => invalidate())
  useMotionValueEvent(finale, "change", () => invalidate())
  useEffect(() => invalidate(), [play, invalidate, reducedMotion, rtl])

  useEffect(() => {
    if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) return
    const move = (event: PointerEvent) => {
      pointer.current = { x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 }
      invalidate()
    }
    window.addEventListener("pointermove", move, { passive: true })
    return () => window.removeEventListener("pointermove", move)
  }, [invalidate, reducedMotion])

  useEffect(
    () => () => {
      car.dispose()
      beam.dispose()
      glow.dispose()
    },
    [car, beam, glow]
  )

  useFrame(({ camera: base }, rawDelta) => {
    const camera = base as THREE.PerspectiveCamera
    // Em aparelhos lentos, pular quadros é melhor do que passar o filme em câmera lenta.
    const delta = Math.min(rawDelta, 0.25)
    const state = now.current
    const ending = finale.get() > 0
    const goalFilm = reducedMotion ? Math.round(film.get()) : film.get()
    const follow = (from: number, to: number, speed: number) =>
      reducedMotion || Math.abs(to - from) < 0.0004 ? to : THREE.MathUtils.damp(from, to, speed, delta)

    state.film = follow(state.film, goalFilm, 5)
    state.finale = ending ? follow(state.finale, finale.get(), 4) : 0
    state.x = follow(state.x, pointer.current.x, 3)
    state.y = follow(state.y, pointer.current.y, 3)
    if (play) state.lit += delta
    const light = reducedMotion ? (play ? 1 : 0) : ignition(state.lit)

    const pose = ending ? REAR : poseAt(state.film)
    const tall = size.width / size.height < 0.9
    const wide = THREE.MathUtils.clamp(1.6 / (size.width / size.height), 1, 2.45)

    // Câmera
    const target = new THREE.Vector3(...pose.target)
    const offset = new THREE.Vector3(...pose.position).sub(target).multiplyScalar(wide)
    if (!ending && state.film < 1) offset.multiplyScalar(1 + (1 - Math.min(1, light)) * 0.12)
    const orbit = new THREE.Spherical().setFromVector3(offset)
    orbit.theta += state.x * 0.16
    orbit.phi = Math.min(1.53, orbit.phi + state.y * 0.06)
    camera.position.setFromSpherical(orbit).add(target)
    camera.lookAt(target)
    // As etiquetas usam a câmera ainda neste quadro, antes do desenho.
    camera.updateMatrixWorld()
    const shift = tall ? { x: 0, y: 0.17 } : { x: rtl ? pose.aside : -pose.aside, y: 0 }
    camera.setViewOffset(size.width, size.height, shift.x * size.width, shift.y * size.height, size.width, size.height)

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = 9 * wide
      scene.fog.far = 24 * wide
    }
    if (fill.current) fill.current.intensity = 1.5 * light * (1 - pose.xray)

    // Carro
    car.body.forEach((m) => fade(m, pose.xray, m === car.lamp || m === car.tail ? 1 : (m.userData.solid ??= m.opacity), 0.1))
    car.lines.opacity = pose.xray * 0.32
    car.lines.visible = pose.xray > 0.01
    fade(car.shell, pose.xray, 1, 0)
    car.cabin.forEach((m) => fade(m, pose.xray, 1, 0.16))
    // Escondidas pela lataria, estas peças não precisam ser desenhadas.
    car.inner.forEach((m) => (m.visible = pose.xray > 0.01))
    car.engine.forEach((m) => {
      m.visible = pose.xray > 0.01
      m.emissive.copy(inspection)
      m.emissiveIntensity = pose.engine * 0.3
      m.color.copy((m.userData.color ??= m.color.clone())).lerp(inspection, pose.engine * 0.45)
    })
    car.tire.color.set(finishes.rubber.color!).lerp(attention, pose.alert * 0.8)
    car.tire.emissive.copy(attention)
    car.tire.emissiveIntensity = pose.alert * 0.22
    if (alertLight.current) alertLight.current.intensity = pose.alert * 3
    if (hood.current) hood.current.rotation.z = pose.hood * 0.95

    const travel = ending ? ease(THREE.MathUtils.clamp(state.finale, 0, 1)) * 2.6 - 1.2 : 0
    if (body.current) body.current.position.x = travel
    wheels.current.forEach((wheel) => (wheel.rotation.z = -travel / WHEEL_Y))

    // Luz
    const beams = light * (ending ? 1 : mix(1, 0.25, Math.min(1, state.film)))
    car.lamp.emissiveIntensity = light * 3
    beam.uniforms.power.value = beams * (1 - pose.xray)
    if (headlight.current) headlight.current.intensity = beams * 60
    sprites.current?.children.forEach((s) => ((s as THREE.Sprite).material.opacity = beams * (1 - pose.xray) * 0.8))
    const brake = ending ? 1 : 0.1
    car.tail.emissiveIntensity = brake * 1.3 * light
    if (tailLight.current) tailLight.current.intensity = ending ? 7 : 0
    tailSprites.current?.children.forEach((s) => ((s as THREE.Sprite).material.opacity = ending ? 0.55 : 0))
    scene.environmentIntensity = pose.ambience * (0.1 + 0.9 * light)

    // Etiquetas
    const near = (index: number) => (ending ? 0 : THREE.MathUtils.clamp(1.9 - Math.abs(state.film - index) * 4, 0, 1))
    for (const [name, index] of [["tire", 2], ["engine", 3]] as const) {
      const element = callouts.current?.[name]
      if (!element) continue
      const at = ANCHORS[name].clone().project(camera)
      element.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px)`
      element.style.opacity = String(near(index))
    }

    const moving =
      Math.abs(state.film - goalFilm) + Math.abs(state.finale - finale.get()) > 0.0004 ||
      Math.abs(state.x - pointer.current.x) + Math.abs(state.y - pointer.current.y) > 0.0004 ||
      (play && light < 1)
    if (moving) invalidate()
  })

  const renderPiece = ({ piece, meshes }: (typeof car.pieces)[number]) => {
    if (piece.part !== "tires" && piece.part !== "wheels") {
      return meshes.map((m, i) => (
        <group key={`${piece.key}-${i}`}>
          <mesh geometry={m.geometry} material={m.look} />
          {m.edges && <lineSegments geometry={m.edges} material={car.lines} />}
        </group>
      ))
    }
    // A geometria já vem no lugar; o grupo só muda o centro do giro para o eixo.
    const x = piece.anchor[0]
    return (
      <group
        key={piece.key}
        position={[x, WHEEL_Y, 0]}
        ref={(group) => {
          if (group) wheels.current.set(piece.key, group)
          return () => void wheels.current.delete(piece.key)
        }}
      >
        {meshes.map((m, i) => (
          <mesh key={i} geometry={m.geometry} material={m.look} position={[-x, -WHEEL_Y, 0]} />
        ))}
      </group>
    )
  }

  const [hx, hy, hz] = car.model.hoodPivot
  const strong = size.width >= 900 && navigator.hardwareConcurrency >= 6 && gl.capabilities.maxTextureSize >= 8192

  return (
    <>
      <directionalLight ref={fill} position={[7, 5, -4]} intensity={0} color="#c6d6f0" />
      <group ref={body}>
        {car.pieces.filter((p) => p.piece.part !== "hood").map(renderPiece)}
        <group position={car.model.hoodPivot} ref={hood}>
          <group position={[-hx, -hy, -hz]}>{car.pieces.filter((p) => p.piece.part === "hood").map(renderPiece)}</group>
        </group>
        <mesh geometry={car.model.shell} material={car.shell} />

        {LAMPS.map(([x, y, z]) => (
          <mesh key={z} material={beam} position={[x + 3.5, y - 0.17, z * 1.35]} rotation={[0, 0, Math.PI / 2 - 0.05]}>
            <cylinderGeometry args={[0.07, 1.15, 7, 48, 1, true]} />
          </mesh>
        ))}
        <group ref={sprites}>
          {LAMPS.map(([x, y, z]) => (
            <sprite key={z} position={[x + 0.12, y, z]} scale={[2.6, 0.5, 1]}>
              <spriteMaterial map={glow} color="#dfeaff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          ))}
        </group>
        <group ref={tailSprites}>
          {TAILS.map(([x, y, z]) => (
            <sprite key={z} position={[x - 0.12, y, z]} scale={[2.2, 0.55, 1]}>
              <spriteMaterial map={glow} color="#ff2a20" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          ))}
        </group>
        <spotLight ref={headlight} position={[2.3, 0.7, 0]} angle={0.62} penumbra={0.9} distance={14} decay={1.6} color="#e4edff" target={aim} />
        <primitive object={aim} />
        <pointLight ref={alertLight} position={[1.7, 0.35, -1.5]} distance={3} color="#f0a51e" />
        <pointLight ref={tailLight} position={[-4.2, 0.9, 0]} distance={7} color="#ff2418" />
      </group>

      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <planeGeometry args={[70, 70]} />
        {strong ? (
          <MeshReflectorMaterial
            resolution={768}
            blur={[260, 70]}
            mixBlur={0.9}
            mixStrength={14}
            mirror={0.75}
            depthScale={0.6}
            minDepthThreshold={0.3}
            maxDepthThreshold={1.3}
            color="#0b0c0e"
            metalness={0.5}
            roughness={0.6}
          />
        ) : (
          <meshStandardMaterial color="#0b0c0e" metalness={0.4} roughness={0.55} />
        )}
      </mesh>
    </>
  )
}

export default function StageScene(props: StageProps) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.75]} camera={{ position: FILM[0].position, fov: 28, near: 0.1, far: 60 }}>
      <color attach="background" args={["#050607"]} />
      <fog attach="fog" args={["#050607", 9, 24]} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#020203"]} />
        <Lightformer intensity={6} position={[0, 5, -1.5]} rotation-x={Math.PI / 2} scale={[9, 0.9, 1]} />
        <Lightformer intensity={0.8} color="#8fa6c9" position={[0, 1.6, -7]} rotation-y={Math.PI} scale={[16, 3.4, 1]} />
        <Lightformer intensity={2.6} color="#c9d8f5" position={[0, 2.9, -7]} rotation-y={Math.PI} scale={[16, 0.35, 1]} />
        <Lightformer intensity={2} color="#b9cdf0" position={[8, 2.2, -2]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer intensity={2.4} color="#c9d8f5" position={[-8, 2.2, 0]} rotation-y={Math.PI / 2} scale={[8, 1.4, 1]} />
        <Lightformer intensity={1.2} position={[0, 2.5, 8]} rotation-y={Math.PI} scale={[12, 1, 1]} />
      </Environment>
      <Film {...props} />
    </Canvas>
  )
}
