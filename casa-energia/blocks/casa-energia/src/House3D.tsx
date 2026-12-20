import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { Appliance, Estado, Piso, Room } from "./model"
import { estadoDivisao, kwhPeriodo } from "./model"
import { COPY, pisoNome, type Lang } from "./i18n"
import { kwh } from "./format"
import { logoMarca } from "./logos"
import { buildModel, buildMovel, floorTexture, makeMats, type Movel } from "./models"
import type { ALPENDRE, Janela, POLIGONO, Porta } from "./sample"

// Maquete 3D: a planta (unidades ~98 por metro) com paredes cortadas a 1,1 m
// para se ver para dentro, mobília de contexto e os aparelhos em 3D. O estado
// de cada aparelho é um ícone de ligar/desligar por cima e um halo no chão.

const U = 98
const CX = 510
const CZ = 545
const WALL_H = 1.1
const WALL_T = 0.1
const OUTER_T = 0.24
const NIVEL: Record<Piso, number> = { cave: -1, rc: 0, andar: 1 }
const GAP_TODOS = 6.5

export type Vista = "todos" | Piso

type Props = {
  vista: Vista
  theme: "light" | "dark"
  lang: Lang
  rooms: Room[]
  contorno: Record<Piso, { x: number; y: number; w: number; h: number }>
  mobilia: Record<Piso, Movel[]>
  portas: Record<Piso, Porta[]>
  janelas: Record<Piso, Janela[]>
  poligono: typeof POLIGONO
  alpendre: typeof ALPENDRE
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
  light: { wall: "#f6f4f1", cap: "#8b857b", outer: "#eceae6", slab: "#d3cec6", heat: "#3b5b76", sel: "#e54400" },
  dark: { wall: "#21211f", cap: "#6f6a62", outer: "#1b1b19", slab: "#2e2e2b", heat: "#7fa1be", sel: "#ff5514" },
}

const ESTADO_COR: Record<"light" | "dark", Record<Estado, string>> = {
  light: { ligado: "#2e6f52", espera: "#a8a298", "sem-sinal": "#3b5b76", avariado: "#e54400" },
  dark: { ligado: "#5cb085", espera: "#65625a", "sem-sinal": "#7fa1be", avariado: "#ff5514" },
}

const toX = (u: number) => (u - CX) / U
const toZ = (u: number) => (u - CZ) / U
const elev = (piso: Piso, vista: Vista) => (vista === "todos" ? NIVEL[piso] * GAP_TODOS : 0)

let haloTex: THREE.CanvasTexture | null = null
function haloTexture() {
  if (haloTex) return haloTex
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const ctx = c.getContext("2d")!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, "rgba(255,255,255,0.9)")
  g.addColorStop(0.5, "rgba(255,255,255,0.45)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  haloTex = new THREE.CanvasTexture(c)
  return haloTex
}

// Ícone de estado: um botão redondo com o símbolo de ligar. Ligado = cheio a
// verde industrial; em espera = contorno; sem sinal = aço com "?"; avariado =
// laranja de sinal com "!".
const iconCache = new Map<string, THREE.CanvasTexture>()
function estadoTexture(estado: Estado, theme: "light" | "dark") {
  const key = `${theme}:${estado}`
  const hit = iconCache.get(key)
  if (hit) return hit
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const ctx = c.getContext("2d")!
  const cor = ESTADO_COR[theme][estado]
  const cheio = estado !== "espera"
  const papel = theme === "dark" ? "#21211f" : "#f6f4f1"
  ctx.beginPath()
  ctx.arc(64, 64, 54, 0, Math.PI * 2)
  ctx.fillStyle = cheio ? cor : papel
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = cheio ? "rgba(246,244,241,0.95)" : cor
  ctx.stroke()
  const fg = cheio ? "#f6f4f1" : cor
  ctx.strokeStyle = fg
  ctx.fillStyle = fg
  ctx.lineCap = "round"
  if (estado === "ligado" || estado === "espera") {
    ctx.lineWidth = 11
    ctx.beginPath()
    ctx.arc(64, 68, 26, -Math.PI / 2 + 0.75, -Math.PI / 2 - 0.75 + Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(64, 30)
    ctx.lineTo(64, 64)
    ctx.stroke()
  } else {
    ctx.font = "bold 72px system-ui, sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText(estado === "avariado" ? "!" : "?", 64, 70)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  iconCache.set(key, t)
  return t
}

type LogoEntry = { tex: THREE.Texture; w: number; h: number; espera: (() => void)[] }
const logoCache = new Map<string, LogoEntry>()
const LOGO_W = 0.22
const LOGO_H = 0.08

// Plano do logótipo: mantém a proporção do ficheiro oficial e cabe numa caixa
// LOGO_W x LOGO_H sem deformar. Fica escondido até a imagem carregar.
function logoPlaca(src: string, onReady: () => void) {
  let e = logoCache.get(src)
  if (!e) {
    const entry: LogoEntry = { tex: new THREE.Texture(), w: 0, h: 0, espera: [] }
    entry.tex = new THREE.TextureLoader().load(src, (t) => {
      const im = t.image as { width: number; height: number }
      entry.w = im.width
      entry.h = im.height
      for (const f of entry.espera.splice(0)) f()
    })
    entry.tex.colorSpace = THREE.SRGBColorSpace
    logoCache.set(src, entry)
    e = entry
  }
  const placa = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: e.tex, transparent: true, depthWrite: false }),
  )
  const entry = e
  const ajustar = () => {
    const k = Math.min(LOGO_W / entry.w, LOGO_H / entry.h)
    placa.scale.set(entry.w * k, entry.h * k, 1)
    placa.visible = true
  }
  if (entry.w) ajustar()
  else {
    placa.visible = false
    entry.espera.push(() => {
      ajustar()
      onReady()
    })
  }
  return placa
}

type Stage = {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  group: THREE.Group
  estrutura: THREE.Group
  estado: THREE.Group
  chaveEstrutura: string
  sun: THREE.DirectionalLight
  render: () => void
  labels: { el: HTMLDivElement; pos: THREE.Vector3; id?: string }[]
  pickables: THREE.Object3D[]
  lastVista: Vista | null
  hover: string | null
  setHover: (id: string | null) => void
}

type EstruturaArgs = Pick<Props, "vista" | "theme" | "rooms" | "contorno" | "mobilia" | "portas" | "janelas" | "poligono" | "alpendre"> & { pisos: Piso[] }

function construirEstrutura(g: THREE.Group, { vista, theme, rooms, contorno, mobilia, portas, janelas, poligono, alpendre, pisos }: EstruturaArgs) {
  const pal = PALETTE[theme]
  const M = makeMats(theme)
  const wallMats = (face: string) => {
    const side = new THREE.MeshStandardMaterial({ color: face, roughness: 0.9 })
    const cap = new THREE.MeshStandardMaterial({ color: pal.cap, roughness: 0.9 })
    return [side, side, cap, side, side, side]
  }
  const innerMats = wallMats(pal.wall)
  const outerMats = wallMats(pal.outer)
  const piece = (x1: number, z1: number, x2: number, z2: number, y: number, h: number, t: number, mats: THREE.Material[], ext: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1)
    if (len + ext < 0.02) return
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + ext, h, t), mats)
    m.position.set((x1 + x2) / 2, y + h / 2, (z1 + z2) / 2)
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
  }
  // Parede com os vãos das portas que lhe caem em cima (paredes alinhadas com os eixos).
  let vaos: Porta[] = []
  let jans: Janela[] = []
  const wall = (x1: number, z1: number, x2: number, z2: number, y: number, h: number, t: number, mats: THREE.Material[]) => {
    const horiz = Math.abs(z1 - z2) < 1e-6
    const vert = Math.abs(x1 - x2) < 1e-6
    const a0 = horiz ? Math.min(x1, x2) : Math.min(z1, z2)
    const a1 = horiz ? Math.max(x1, x2) : Math.max(z1, z2)
    const gaps: [number, number][] = []
    const vidros: [number, number, number][] = []
    if (horiz || vert) {
      for (const j of jans) {
        if ((j.eixo === "h") !== horiz) continue
        const off = horiz ? Math.abs(toZ(j.y) - z1) : Math.abs(toX(j.x) - x1)
        if (off > 0.36) continue
        const c = horiz ? toX(j.x) : toZ(j.y)
        const g0 = Math.max(a0, c - j.w / U / 2)
        const g1 = Math.min(a1, c + j.w / U / 2)
        if (g1 <= g0) continue
        gaps.push([g0, g1])
        // Janela: peitoril em parede e vidro até ao corte; as janelas altas
        // descem o vidro para continuarem visíveis.
        vidros.push([g0, g1, Math.min(j.peitoril, h - 0.3)])
      }
      for (const d of vaos) {
        if ((d.eixo === "h") !== horiz) continue
        const off = horiz ? Math.abs(toZ(d.y) - z1) : Math.abs(toX(d.x) - x1)
        if (off > 0.36) continue
        const c = horiz ? toX(d.x) : toZ(d.y)
        const g0 = Math.max(a0, c - d.w / U / 2)
        const g1 = Math.min(a1, c + d.w / U / 2)
        if (g1 > g0) gaps.push([g0, g1])
      }
    }
    if (!gaps.length) {
      piece(x1, z1, x2, z2, y, h, t, mats, t)
      return
    }
    gaps.sort((p, q) => p[0] - q[0])
    let cur = a0
    const at = (v: number): [number, number] => (horiz ? [v, z1] : [x1, v])
    for (const [g0, g1, sill] of vidros) {
      if (sill > 0.01) piece(...at(g0), ...at(g1), y, sill, t, mats, 0)
      const pane = new THREE.Mesh(new THREE.BoxGeometry(g1 - g0, h - sill, 0.02), M.glassPane)
      const [cx, cz] = at((g0 + g1) / 2)
      pane.position.set(cx, y + sill + (h - sill) / 2, cz)
      pane.rotation.y = horiz ? 0 : Math.PI / 2
      g.add(pane)
      const frame = new THREE.Mesh(new THREE.BoxGeometry(g1 - g0, 0.04, t + 0.02), M.darkGrey)
      frame.position.set(cx, y + Math.max(sill, 0.02), cz)
      frame.rotation.y = pane.rotation.y
      g.add(frame)
    }
    for (const [g0, g1] of [...gaps, [a1, a1] as [number, number]]) {
      if (g0 > cur) {
        const ext = (cur === a0 ? t / 2 : 0) + (g0 === a1 ? t / 2 : 0)
        piece(...at(cur), ...at(g0), y, h, t, mats, ext)
      }
      cur = Math.max(cur, g1)
    }
  }

  for (const piso of pisos) {
    const y = elev(piso, vista)
    const c = contorno[piso]
    vaos = portas[piso] ?? []
    jans = janelas[piso] ?? []
    const poly: [number, number][] = poligono[piso] ?? [
      [c.x, c.y],
      [c.x + c.w, c.y],
      [c.x + c.w, c.y + c.h],
      [c.x, c.y + c.h],
    ]
    const shape = new THREE.Shape(poly.map(([px, py]) => new THREE.Vector2(toX(px), -toZ(py))))
    const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false })
    slabGeo.rotateX(-Math.PI / 2)
    const slab = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: pal.slab, roughness: 0.95 }))
    slab.position.y = y - 0.3
    slab.receiveShadow = true
    g.add(slab)

    poly.forEach(([px, py], i) => {
      const [qx, qy] = poly[(i + 1) % poly.length]
      wall(toX(px), toZ(py), toX(qx), toZ(qy), y, WALL_H + 0.15, OUTER_T, outerMats)
    })

    // Alpendre exterior: pavimento de pedra e pilares, sem paredes
    const alp = alpendre[piso]
    if (alp) {
      const pedra = floorTexture("mosaico", theme).clone()
      for (const a of alp.areas) {
        const tex = pedra.clone()
        tex.repeat.set(a.w / U / 0.6, a.h / U / 0.6)
        tex.needsUpdate = true
        const f = new THREE.Mesh(
          new THREE.BoxGeometry(a.w / U, 0.12, a.h / U),
          new THREE.MeshStandardMaterial({ map: tex, color: theme === "dark" ? "#8d877c" : "#ddd6ca", roughness: 0.85 }),
        )
        f.position.set(toX(a.x + a.w / 2), y - 0.08, toZ(a.y + a.h / 2))
        f.receiveShadow = true
        g.add(f)
      }
      for (const [px, py] of alp.pilares) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, WALL_H + 0.15, 0.22), outerMats)
        p.position.set(toX(px), y + (WALL_H + 0.15) / 2, toZ(py))
        p.castShadow = true
        g.add(p)
      }
    }

    // Folhas das portas, abertas a 90°
    const folhaMat = new THREE.MeshStandardMaterial({ color: theme === "dark" ? "#7a5a3c" : "#c08a4e", roughness: 0.6 })
    const portaoMat = new THREE.MeshStandardMaterial({ color: theme === "dark" ? "#5b6066" : "#a7adb3", roughness: 0.5, metalness: 0.2 })
    for (const d of vaos) {
      if (d.portao) {
        // Portão seccionado fechado: painéis horizontais até ao corte da parede
        const w = d.w / U
        const hp = WALL_H + 0.15
        const n = 4
        for (let i = 0; i < n; i++) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(w, hp / n - 0.02, 0.05), portaoMat)
          if (d.eixo === "h") p.position.set(toX(d.x), y + (i + 0.5) * (hp / n), toZ(d.y))
          else {
            p.rotation.y = Math.PI / 2
            p.position.set(toX(d.x), y + (i + 0.5) * (hp / n), toZ(d.y))
          }
          p.castShadow = true
          g.add(p)
        }
        continue
      }
      if (d.vao) continue
      const w = d.w / U - 0.04
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.02, w), folhaMat)
      const dir = d.abre ?? 1
      if (d.eixo === "h") {
        // dobradiça na ponta esquerda; a folha fica perpendicular, para +z ou -z
        leaf.position.set(toX(d.x) - d.w / U / 2 + 0.03, y + 0.51, toZ(d.y) + (dir * w) / 2)
      } else {
        leaf.rotation.y = Math.PI / 2
        leaf.position.set(toX(d.x) + (dir * w) / 2, y + 0.51, toZ(d.y) - d.w / U / 2 + 0.03)
      }
      leaf.castShadow = true
      g.add(leaf)
    }

    for (const r of rooms.filter((x) => x.piso === piso)) {
      const [x1, z1, x2, z2] = [toX(r.x), toZ(r.y), toX(r.x + r.w), toZ(r.y + r.h)]
      for (const [p1, q1, p2, q2] of [
        [x1, z1, x2, z1],
        [x2, z1, x2, z2],
        [x2, z2, x1, z2],
        [x1, z2, x1, z1],
      ])
        wall(p1, q1, p2, q2, y, WALL_H, WALL_T, innerMats)
    }

    for (const mv of mobilia[piso]) {
      const m = buildMovel(mv, M)
      m.position.set(toX(mv.x), y, toZ(mv.y))
      m.rotation.y = ((mv.rot ?? 0) * Math.PI) / 180
      g.add(m)
    }
  }
}

export function House3D(props: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const propsRef = useRef(props)
  propsRef.current = props

  useEffect(() => {
    const host = hostRef.current!
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      host.textContent = COPY[propsRef.current.lang].sem3d
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0x6b655c, 1.15))
    const sun = new THREE.DirectionalLight(0xfff3e0, 2.2)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.near = 1
    sun.shadow.camera.far = 80
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    sun.shadow.radius = 4
    scene.add(sun)
    scene.add(sun.target)
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5)
    fill.position.set(8, 6, -6)
    scene.add(fill)

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = false
    controls.maxPolarAngle = Math.PI * 0.46
    controls.minDistance = 4
    controls.maxDistance = 60

    const group = new THREE.Group()
    const estrutura = new THREE.Group()
    const estado = new THREE.Group()
    group.add(estrutura)
    group.add(estado)
    scene.add(group)

    const s: Stage = {
      renderer,
      scene,
      camera,
      controls,
      group,
      estrutura,
      estado,
      chaveEstrutura: "",
      sun,
      labels: [],
      pickables: [],
      lastVista: null,
      hover: null,
      render: () => {},
      setHover: () => {},
    }
    const v = new THREE.Vector3()
    s.render = () => {
      renderer.render(scene, camera)
      const w = host.clientWidth
      const h = host.clientHeight
      for (const l of s.labels) {
        if (l.el.dataset.hidden === "1") {
          l.el.style.display = "none"
          continue
        }
        v.copy(l.pos).project(camera)
        l.el.style.display = v.z > 1 ? "none" : ""
        l.el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`
      }
    }
    s.setHover = (id) => {
      if (s.hover === id) return
      s.hover = id
      const sel = propsRef.current.selecionado
      for (const l of s.labels) if (l.id) l.el.dataset.hidden = l.id === id || l.id === sel ? "0" : "1"
      s.render()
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

    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: { x: number; y: number } | null = null
    type Hit = { kind: "aparelho" | "divisao"; id: string; piso: Piso }
    const hit = (e: PointerEvent): Hit | undefined => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      for (const x of ray.intersectObjects(s.pickables, true)) {
        let o: THREE.Object3D | null = x.object
        while (o && !o.userData.kind) o = o.parent
        if (o) return o.userData as Hit
      }
      return undefined
    }
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY })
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
      const d = hit(e)
      renderer.domElement.style.cursor = d ? "pointer" : "grab"
      s.setHover(d?.kind === "aparelho" ? d.id : null)
    }
    const onLeave = () => s.setHover(null)
    const el = renderer.domElement
    el.addEventListener("pointerdown", onDown)
    el.addEventListener("pointerup", onUp)
    el.addEventListener("pointermove", onMove)
    el.addEventListener("pointerleave", onLeave)

    return () => {
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      el.remove()
      stage.current = null
    }
  }, [])

  useEffect(() => {
    const s = stage.current
    if (!s) return
    const { vista, theme, rooms, contorno, mobilia, portas, janelas, poligono, alpendre, aparelhos, dias, porDivisao, divisao, selecionado } = props
    const pal = PALETTE[theme]

    const limpar = (g: THREE.Group) => {
      for (const child of [...g.children]) {
        g.remove(child)
        child.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
      }
    }

    const pisos: Piso[] = vista === "todos" ? ["cave", "rc", "andar"] : [vista]
    const roomPiso = new Map(rooms.map((r) => [r.id, r.piso]))
    const maxRoom = Math.max(...porDivisao.values(), 0.001)

    const chaveEstrutura = [vista, theme, rooms, contorno, mobilia, portas, janelas, poligono, alpendre].map((v) => JSON.stringify(v)).join("|")
    if (s.chaveEstrutura !== chaveEstrutura) {
      s.chaveEstrutura = chaveEstrutura
      limpar(s.estrutura)
      construirEstrutura(s.estrutura, { vista, theme, rooms, contorno, mobilia, portas, janelas, poligono, alpendre, pisos })
    }

    limpar(s.estado)
    s.pickables = []
    const labelHost = labelsRef.current!
    labelHost.textContent = ""
    s.labels = []
    const M = makeMats(theme)

    const addLabel = (
      title: string,
      sub: string | null,
      pos: THREE.Vector3,
      cls: string,
      id?: string,
      estado?: "avariado" | "sem-sinal" | null,
    ) => {
      const el = document.createElement("div")
      el.className = `l3 ${cls}`
      const b = document.createElement("b")
      b.textContent = title
      el.appendChild(b)
      if (estado) {
        const led = document.createElement("i")
        led.className = `room-led ${estado}`
        el.appendChild(led)
      }
      if (sub) {
        const sp = document.createElement("span")
        sp.textContent = sub
        el.appendChild(sp)
      }
      if (id) el.dataset.hidden = id === selecionado ? "0" : "1"
      labelHost.appendChild(el)
      s.labels.push({ el, pos, id })
    }

    for (const piso of pisos) {
      const y = elev(piso, vista)
      const c = contorno[piso]
      const alp = alpendre[piso]
      if (alp) {
        addLabel(COPY[props.lang].alpendre, null, new THREE.Vector3(toX(alp.areas[0].x + 20), y + 0.05, toZ(alp.areas[0].y + alp.areas[0].h / 2)), "room")
      }

      for (const r of rooms.filter((x) => x.piso === piso)) {
        const k = porDivisao.get(r.id) ?? 0
        const tex = floorTexture(r.chao ?? "madeira", theme).clone()
        const rep = r.chao === "madeira" ? 1.2 : 0.8
        tex.repeat.set(r.w / U / rep, r.h / U / rep)
        tex.needsUpdate = true
        const sel = divisao === r.id
        const tint = new THREE.Color("#ffffff").lerp(new THREE.Color(pal.heat), sel ? 0.35 : (k / maxRoom) * 0.16)
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(r.w / U, r.h / U),
          new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: r.chao === "mosaico" ? 0.35 : 0.75 }),
        )
        floor.rotation.x = -Math.PI / 2
        floor.position.set(toX(r.x + r.w / 2), y + 0.005, toZ(r.y + r.h / 2))
        floor.receiveShadow = true
        floor.userData = { kind: "divisao", id: r.id, piso }
        s.estado.add(floor)
        s.pickables.push(floor)

        if (vista !== "todos") {
          const [x1, z2] = [toX(r.x), toZ(r.y + r.h)]
          addLabel(
            r.nome,
            k > 0 ? kwh(k) : null,
            new THREE.Vector3(x1 + 0.3, y + 0.05, z2 - 0.3),
            "room",
            undefined,
            estadoDivisao(aparelhos, r.id),
          )
        }
      }

      if (vista === "todos") {
        const tot = aparelhos
          .filter((a) => roomPiso.get(a.divisao) === piso)
          .reduce((acc, a) => acc + kwhPeriodo(a.diario, dias), 0)
        addLabel(pisoNome(props.lang, piso), kwh(tot), new THREE.Vector3(toX(c.x) - 0.4, y + 0.5, toZ(c.y + c.h)), "floor")
      }
    }

    const halo = haloTexture()
    const iconesPostos: THREE.Vector3[] = []
    for (const a of aparelhos) {
      const piso = roomPiso.get(a.divisao)
      if (!piso || !pisos.includes(piso) || !a.tipo) continue
      const y = elev(piso, vista)
      const x = toX(a.x)
      const z = toZ(a.y)
      const { group, altura, raio } = buildModel(a.tipo, M)
      const caixa = new THREE.Box3().setFromObject(group)
      group.position.set(x, y, z)
      group.rotation.y = ((a.rot ?? 0) * Math.PI) / 180
      group.userData = { kind: "aparelho", id: a.id, piso }
      if (a.estado === "ligado") {
        group.traverse((o) => {
          if (o.userData.screen) {
            ;(o as THREE.Mesh).material = new THREE.MeshStandardMaterial({
              color: "#0a0b0d",
              emissive: "#5b7fa8",
              emissiveIntensity: 0.9,
              roughness: 0.2,
            })
          }
        })
      }
      const src = logoMarca(a.marca, theme)
      if (src && vista !== "todos") {
        const placa = logoPlaca(src, () => stage.current === s && s.render())
        const py = Math.max(Math.min(altura * 0.55, altura - 0.08), caixa.min.y + 0.08)
        placa.position.set(0, Math.min(py, caixa.max.y - 0.08), caixa.max.z + 0.005)
        group.add(placa)
      }
      s.estado.add(group)
      s.pickables.push(group)

      const dim = divisao !== null && a.divisao !== divisao
      const cor = new THREE.Color(ESTADO_COR[theme][a.estado])
      if (a.estado !== "espera" && !dim) {
        const d = new THREE.Mesh(
          new THREE.PlaneGeometry(raio * 2.6, raio * 2.6),
          new THREE.MeshBasicMaterial({
            map: halo,
            color: cor,
            transparent: true,
            depthWrite: false,
            opacity: a.estado === "ligado" ? 0.55 : 0.85,
          }),
        )
        d.rotation.x = -Math.PI / 2
        d.position.set(x, y + 0.012, z)
        s.estado.add(d)
      }
      const led = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: estadoTexture(a.estado, theme),
          transparent: true,
          opacity: dim ? 0.3 : 1,
          depthTest: false,
          sizeAttenuation: false,
        }),
      )
      // Exceções em grande; o normal fica discreto para não encher a maquete
      const base = a.estado === "avariado" || a.estado === "sem-sinal" ? 0.028 : a.estado === "ligado" ? 0.02 : 0.017
      const sc = base * (vista === "todos" ? 0.85 : 1)
      led.scale.set(sc, sc, 1)
      led.renderOrder = a.estado === "avariado" || a.estado === "sem-sinal" ? 12 : 10
      // Aparelhos no mesmo sítio (placa + exaustor, forno + micro-ondas): empilhar os ícones
      let ly = y + altura + 0.18
      while (iconesPostos.some((q) => Math.hypot(q.x - x, q.z - z) < 0.4 && Math.abs(q.y - ly) < 0.32)) ly += 0.32
      iconesPostos.push(new THREE.Vector3(x, ly, z))
      led.position.set(x, ly, z)
      led.userData = { kind: "aparelho", id: a.id, piso }
      s.estado.add(led)
      s.pickables.push(led)

      if (selecionado === a.id) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(raio * 1.15, raio * 1.15 + 0.05, 48),
          new THREE.MeshBasicMaterial({ color: pal.sel, transparent: true, depthWrite: false }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.set(x, y + 0.015, z)
        s.estado.add(ring)
      }
      addLabel(a.nome, kwh(kwhPeriodo(a.diario, dias)), new THREE.Vector3(x, ly + 0.2, z), "ap", a.id)
    }

    if (s.lastVista !== vista) {
      s.lastVista = vista
      if (vista === "todos") {
        s.controls.target.set(0, 0, 0)
        s.camera.position.set(17, 15, 24)
      } else {
        const c = contorno[vista]
        s.controls.target.set(toX(c.x + c.w / 2), 0, toZ(c.y + c.h / 2))
        s.camera.position.set(s.controls.target.x + 4, 15.5, s.controls.target.z + 12.5)
      }
      s.controls.update()
    }
    // Na casa toda, os pisos de cima fariam sombra nos de baixo: sem sombras.
    s.sun.castShadow = vista !== "todos"
    const span = 8
    s.sun.target.position.set(0, 0, 0)
    s.sun.position.set(-7, 18, 9)
    s.sun.shadow.camera.left = -span
    s.sun.shadow.camera.right = span
    s.sun.shadow.camera.top = span
    s.sun.shadow.camera.bottom = -span
    s.sun.shadow.camera.updateProjectionMatrix()
    s.hover = null
    s.render()
  }, [
    props.vista,
    props.theme,
    props.lang,
    props.rooms,
    props.aparelhos,
    props.dias,
    props.porDivisao,
    props.divisao,
    props.selecionado,
    props.contorno,
    props.mobilia,
    props.portas,
    props.janelas,
    props.poligono,
    props.alpendre,
  ])

  return (
    <div className="h3d">
      <div ref={hostRef} className="h3d-canvas" />
      <div ref={labelsRef} className="h3d-labels" />
    </div>
  )
}
