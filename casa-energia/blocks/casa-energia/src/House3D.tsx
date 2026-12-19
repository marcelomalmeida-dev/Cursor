import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { Appliance, Estado, Piso, Room } from "./model"
import { kwhPeriodo, PISOS } from "./model"
import { kwh } from "./format"

// Maquete 3D: a planta (unidades ~98 por metro) levantada em paredes baixas,
// para se ver para dentro. "Casa toda" afasta os três pisos na vertical.

const U = 98
const CX = 510
const CZ = 545
const WALL_H = 0.9
const WALL_T = 0.08
const NIVEL: Record<Piso, number> = { cave: -1, rc: 0, andar: 1 }
const GAP_TODOS = 6.5

export type Vista = "todos" | Piso

type Props = {
  vista: Vista
  theme: "light" | "dark"
  rooms: Room[]
  contorno: Record<Piso, { x: number; y: number; w: number; h: number }>
  aparelhos: Appliance[]
  dias: number
  porDivisao: Map<string, number>
  divisao: string | null
  selecionado: string | null
  onRoom: (id: string) => void
  onPick: (id: string) => void
  onPiso: (p: Piso) => void
}

const PALETTE = {
  light: {
    floor: "#f3f1ec",
    wall: "#e4dfd6",
    outer: "#c9c2b6",
    heat: "#257de0",
    idle: "#ffffff",
    idleRing: "#8b857b",
    sel: "#252320",
    ghost: "#e9e6e0",
  },
  dark: {
    floor: "#2a2927",
    wall: "#4a4743",
    outer: "#6f6a62",
    heat: "#338ced",
    idle: "#3a3835",
    idleRing: "#a39e94",
    sel: "#f2efe9",
    ghost: "#232220",
  },
}

const ESTADO_COR: Record<Estado, string> = {
  ligado: "#16a34a",
  espera: "",
  "sem-sinal": "#e09a03",
  avariado: "#dc2626",
}

const toX = (u: number) => (u - CX) / U
const toZ = (u: number) => (u - CZ) / U

function elev(piso: Piso, vista: Vista) {
  return vista === "todos" ? NIVEL[piso] * GAP_TODOS : 0
}

export function House3D(props: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  // Estado do three.js que sobrevive entre renders.
  const stage = useRef<{
    renderer: THREE.WebGLRenderer
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    controls: OrbitControls
    group: THREE.Group
    render: () => void
    labels: { el: HTMLDivElement; pos: THREE.Vector3 }[]
    pickables: THREE.Object3D[]
    lastVista: Vista | null
  } | null>(null)
  const propsRef = useRef(props)
  propsRef.current = props

  // Montar o renderer uma vez.
  useEffect(() => {
    const host = hostRef.current!
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      host.textContent = "Este browser não mostra 3D. Usa a vista Planta."
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.6))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(-6, 14, 9)
    scene.add(sun)

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = false
    controls.maxPolarAngle = Math.PI * 0.47
    controls.minDistance = 6
    controls.maxDistance = 60

    const group = new THREE.Group()
    scene.add(group)

    const s = {
      renderer,
      scene,
      camera,
      controls,
      group,
      labels: [] as { el: HTMLDivElement; pos: THREE.Vector3 }[],
      pickables: [] as THREE.Object3D[],
      lastVista: null as Vista | null,
      render: () => {},
    }
    const v = new THREE.Vector3()
    s.render = () => {
      renderer.render(scene, camera)
      const w = host.clientWidth
      const h = host.clientHeight
      for (const l of s.labels) {
        v.copy(l.pos).project(camera)
        const hidden = v.z > 1
        l.el.style.display = hidden ? "none" : ""
        l.el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`
      }
    }
    controls.addEventListener("change", s.render)
    stage.current = s

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = `${w}px`
      renderer.domElement.style.height = `${h}px`
      camera.aspect = w / Math.max(h, 1)
      camera.updateProjectionMatrix()
      s.render()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    // Clique (sem arrastar) escolhe um aparelho ou uma divisão.
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY })
    const hit = (e: PointerEvent | MouseEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      return ray.intersectObjects(s.pickables, false)[0]?.object.userData as
        | { kind: "aparelho" | "divisao"; id: string; piso: Piso }
        | undefined
    }
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return
      down = null
      const d = hit(e)
      const p = propsRef.current
      if (!d) return
      if (p.vista === "todos") p.onPiso(d.piso)
      if (d.kind === "aparelho") p.onPick(d.id)
      else if (p.vista !== "todos") p.onRoom(d.id)
    }
    const onMove = (e: PointerEvent) => {
      if (e.buttons) return
      renderer.domElement.style.cursor = hit(e) ? "pointer" : "grab"
    }
    renderer.domElement.addEventListener("pointerdown", onDown)
    renderer.domElement.addEventListener("pointerup", onUp)
    renderer.domElement.addEventListener("pointermove", onMove)

    return () => {
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      stage.current = null
    }
  }, [])

  // Reconstruir a cena quando os dados ou a vista mudam.
  useEffect(() => {
    const s = stage.current
    if (!s) return
    const { vista, theme, rooms, contorno, aparelhos, dias, porDivisao, divisao, selecionado } = props
    const pal = PALETTE[theme]

    for (const child of [...s.group.children]) {
      s.group.remove(child)
      child.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
    }
    s.pickables = []
    const labelHost = labelsRef.current!
    labelHost.textContent = ""
    s.labels = []

    const pisos: Piso[] = vista === "todos" ? ["cave", "rc", "andar"] : [vista]
    const roomPiso = new Map(rooms.map((r) => [r.id, r.piso]))
    const maxRoom = Math.max(...porDivisao.values(), 0.001)
    const maxK = Math.max(...aparelhos.map((a) => kwhPeriodo(a.diario, dias)), 0.001)

    const addLabel = (title: string, sub: string | null, pos: THREE.Vector3, cls: string) => {
      const el = document.createElement("div")
      el.className = `l3 ${cls}`
      const b = document.createElement("b")
      b.textContent = title
      el.appendChild(b)
      if (sub) {
        const sp = document.createElement("span")
        sp.textContent = sub
        el.appendChild(sp)
      }
      labelHost.appendChild(el)
      s.labels.push({ el, pos })
    }

    const wallMat = new THREE.MeshLambertMaterial({ color: pal.wall })
    const outerMat = new THREE.MeshLambertMaterial({ color: pal.outer })
    const wall = (x1: number, z1: number, x2: number, z2: number, y: number, h: number, mat: THREE.Material) => {
      const len = Math.hypot(x2 - x1, z2 - z1)
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + WALL_T, h, WALL_T), mat)
      m.position.set((x1 + x2) / 2, y + h / 2, (z1 + z2) / 2)
      m.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
      s.group.add(m)
    }

    for (const piso of pisos) {
      const y = elev(piso, vista)
      const c = contorno[piso]
      // Laje do piso
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(c.w / U, 0.12, c.h / U),
        new THREE.MeshLambertMaterial({ color: pal.ghost }),
      )
      slab.position.set(toX(c.x + c.w / 2), y - 0.07, toZ(c.y + c.h / 2))
      s.group.add(slab)
      // Paredes exteriores, um pouco mais altas
      const [ax, az, bx, bz] = [toX(c.x), toZ(c.y), toX(c.x + c.w), toZ(c.y + c.h)]
      wall(ax, az, bx, az, y, WALL_H + 0.25, outerMat)
      wall(bx, az, bx, bz, y, WALL_H + 0.25, outerMat)
      wall(bx, bz, ax, bz, y, WALL_H + 0.25, outerMat)
      wall(ax, bz, ax, az, y, WALL_H + 0.25, outerMat)

      for (const r of rooms.filter((x) => x.piso === piso)) {
        const k = porDivisao.get(r.id) ?? 0
        const col = new THREE.Color(pal.floor).lerp(new THREE.Color(pal.heat), (k / maxRoom) * (theme === "dark" ? 0.28 : 0.38))
        const sel = divisao === r.id
        const floor = new THREE.Mesh(
          new THREE.BoxGeometry(r.w / U, 0.04, r.h / U),
          new THREE.MeshLambertMaterial({ color: sel ? new THREE.Color(pal.heat).lerp(col, 0.4) : col }),
        )
        floor.position.set(toX(r.x + r.w / 2), y + 0.02, toZ(r.y + r.h / 2))
        floor.userData = { kind: "divisao", id: r.id, piso }
        s.group.add(floor)
        s.pickables.push(floor)
        const [x1, z1, x2, z2] = [toX(r.x), toZ(r.y), toX(r.x + r.w), toZ(r.y + r.h)]
        wall(x1, z1, x2, z1, y, WALL_H, wallMat)
        wall(x2, z1, x2, z2, y, WALL_H, wallMat)
        wall(x2, z2, x1, z2, y, WALL_H, wallMat)
        wall(x1, z2, x1, z1, y, WALL_H, wallMat)
        if (vista !== "todos") {
          addLabel(
            r.nome,
            k > 0 ? kwh(k) : null,
            new THREE.Vector3(x1 + 0.3, y + 0.1, z2 - 0.25),
            "room",
          )
        }
      }

      if (vista === "todos") {
        const tot = aparelhos
          .filter((a) => roomPiso.get(a.divisao) === piso)
          .reduce((acc, a) => acc + kwhPeriodo(a.diario, dias), 0)
        addLabel(
          PISOS.find((p) => p.id === piso)!.nome,
          kwh(tot),
          new THREE.Vector3(toX(c.x) - 0.3, y + 0.4, toZ(c.y + c.h)),
          "floor",
        )
      }
    }

    // Aparelhos
    for (const a of aparelhos) {
      const piso = roomPiso.get(a.divisao)
      if (!piso || !pisos.includes(piso)) continue
      const y = elev(piso, vista)
      const k = kwhPeriodo(a.diario, dias)
      const r = 0.16 + 0.34 * Math.sqrt(k / maxK)
      const x = toX(a.x)
      const z = toZ(a.y)
      const cy = y + 0.45 + r
      const isSel = selecionado === a.id
      const dim = divisao !== null && a.divisao !== divisao

      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, cy - y, 6),
        new THREE.MeshLambertMaterial({ color: pal.idleRing, transparent: dim, opacity: dim ? 0.25 : 1 }),
      )
      pin.position.set(x, y + (cy - y) / 2, z)
      s.group.add(pin)

      const color = a.estado === "espera" ? pal.idle : ESTADO_COR[a.estado]
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(r, 28, 18),
        new THREE.MeshLambertMaterial({
          color,
          emissive: a.estado === "ligado" ? new THREE.Color(color).multiplyScalar(0.25) : new THREE.Color(0),
          transparent: dim,
          opacity: dim ? 0.25 : 1,
        }),
      )
      ball.position.set(x, cy, z)
      ball.userData = { kind: "aparelho", id: a.id, piso }
      s.group.add(ball)
      s.pickables.push(ball)

      if (a.estado === "espera") {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.025, 6, 32),
          new THREE.MeshBasicMaterial({ color: pal.idleRing, transparent: dim, opacity: dim ? 0.25 : 1 }),
        )
        ring.position.copy(ball.position)
        s.group.add(ring)
      }
      if (isSel) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.14, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: pal.sel }))
        ring.rotation.x = Math.PI / 2
        ring.position.copy(ball.position)
        s.group.add(ring)
      }
      if (vista !== "todos" || isSel) {
        addLabel(a.nome, null, new THREE.Vector3(x, cy + r + 0.12, z), `ap${dim ? " dim" : ""}${isSel ? " sel" : ""}`)
      }
    }

    // Câmara: só se reposiciona quando a vista muda.
    if (s.lastVista !== vista) {
      s.lastVista = vista
      if (vista === "todos") {
        s.controls.target.set(0, 0, 0)
        s.camera.position.set(19, 17, 27)
      } else {
        const c = contorno[vista]
        s.controls.target.set(toX(c.x + c.w / 2), 0, toZ(c.y + c.h / 2))
        s.camera.position.set(s.controls.target.x + 4, 15.5, s.controls.target.z + 11.5)
      }
      s.controls.update()
    }
    s.render()
  }, [props.vista, props.theme, props.rooms, props.aparelhos, props.dias, props.porDivisao, props.divisao, props.selecionado, props.contorno])

  return (
    <div className="h3d">
      <div ref={hostRef} className="h3d-canvas" />
      <div ref={labelsRef} className="h3d-labels" />
      <div className="h3d-hint">Arrasta para rodar · roda do rato para zoom</div>
    </div>
  )
}
