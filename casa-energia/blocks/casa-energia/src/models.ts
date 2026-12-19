import * as THREE from "three"

// Modelos simples feitos de primitivas, em metros. Origem no chão, ao centro
// da base; a frente do aparelho olha para +Z.

export type Tipo =
  | "frigorifico"
  | "frigobar"
  | "forno"
  | "placa"
  | "exaustor"
  | "microondas"
  | "loica"
  | "roupa"
  | "secar"
  | "tv"
  | "consola"
  | "ac"
  | "monitor"
  | "bomba-calor"
  | "bomba-agua"

export type Mats = ReturnType<typeof makeMats>

export function makeMats(theme: "light" | "dark") {
  const dark = theme === "dark"
  const std = (color: string, roughness = 0.6, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  return {
    white: std(dark ? "#d9d7d2" : "#f4f3f0", 0.35),
    steel: std(dark ? "#9ea3a8" : "#cdd1d5", 0.35, 0.25),
    black: std("#1c1d1f", 0.25, 0.1),
    glass: std("#0c0d0f", 0.08, 0.3),
    screen: new THREE.MeshStandardMaterial({ color: "#0a0b0d", roughness: 0.12, metalness: 0.2, emissive: "#1d2a3a", emissiveIntensity: 0 }),
    darkGrey: std("#3a3c40", 0.5),
    chrome: std("#e2e4e6", 0.2, 0.35),
    counter: std(dark ? "#5b5550" : "#e7e2da", 0.4),
    cabinet: std(dark ? "#3f3b37" : "#ffffff", 0.55),
    wood: std(dark ? "#5a4636" : "#b08963", 0.7),
    fabric: std(dark ? "#4a4e57" : "#9aa1ab", 0.95),
    fabricLight: std(dark ? "#6b6f78" : "#e9e6df", 0.95),
    pillow: std(dark ? "#8a8d93" : "#ffffff", 0.95),
    // Cozinha: móveis antracite, superiores em folha de madeira
    anthracite: std(dark ? "#3a3e43" : "#5d636b", 0.45),
    veneer: std(dark ? "#6b4f37" : "#a97c52", 0.65),
    navy: std(dark ? "#1b2433" : "#26324a", 0.8),
    curtain: std(dark ? "#a39d90" : "#ebe5d8", 0.95),
    sofa: std(dark ? "#55595f" : "#80858c", 0.95),
    wardrobe: std(dark ? "#4a3f38" : "#6a5a50", 0.7),
    pumpBlue: std(dark ? "#2e5d8f" : "#2f6fb3", 0.4),
    stair: std(dark ? "#6f6a63" : "#bdb6ab", 0.6),
    stairLight: std(dark ? "#86807a" : "#d8d2c7", 0.6),
    deskTop: std(dark ? "#9a9b9d" : "#d9dadc", 0.5),
    glassPane: new THREE.MeshStandardMaterial({ color: dark ? "#7fa6c4" : "#a9cde6", transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1 }),
    fire: new THREE.MeshStandardMaterial({ color: "#2a0d05", emissive: "#d2460f", emissiveIntensity: 0.9, roughness: 0.6 }),
  }
}

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y + h / 2, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function roundBox(w: number, h: number, d: number, r: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const shape = new THREE.Shape()
  const hw = w / 2 - r
  const hh = h / 2 - r
  shape.moveTo(-hw, -h / 2)
  shape.lineTo(hw, -h / 2)
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh)
  shape.lineTo(w / 2, hh)
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2)
  shape.lineTo(-hw, h / 2)
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh)
  shape.lineTo(-w / 2, -hh)
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2)
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 6 })
  g.translate(0, 0, -d / 2)
  const m = new THREE.Mesh(g, mat)
  m.position.set(x, y + h / 2, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Porta redonda de máquina de lavar/secar, na face da frente. */
function drumDoor(g: THREE.Group, M: Mats, y: number, z: number) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 12, 40), M.chrome)
  ring.position.set(0, y, z + 0.01)
  g.add(ring)
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.155, 40), M.glass)
  glass.position.set(0, y, z + 0.005)
  g.add(glass)
}

export function buildModel(tipo: Tipo, M: Mats): { group: THREE.Group; altura: number; raio: number } {
  const g = new THREE.Group()
  let altura = 0.9
  let raio = 0.45
  switch (tipo) {
    case "frigorifico": {
      // Combinado encastrado numa coluna antracite (duas portas)
      altura = 2.1
      g.add(box(0.6, 2.1, 0.6, M.anthracite))
      g.add(box(0.58, 0.006, 0.605, M.darkGrey, 0, 0.98, 0))
      g.add(box(0.58, 0.006, 0.605, M.darkGrey, 0, 1.78, 0))
      g.add(box(0.012, 0.6, 0.02, M.chrome, -0.27, 1.05, 0.31))
      g.add(box(0.012, 0.5, 0.02, M.chrome, -0.27, 0.4, 0.31))
      raio = 0.45
      break
    }
    case "frigobar": {
      altura = 0.85
      g.add(roundBox(0.48, 0.85, 0.5, 0.03, M.white))
      g.add(box(0.02, 0.3, 0.025, M.darkGrey, -0.19, 0.45, 0.26))
      raio = 0.38
      break
    }
    case "forno": {
      // Coluna antracite: forno a meia altura (o micro-ondas fica por cima)
      altura = 2.1
      g.add(box(0.6, 2.1, 0.6, M.anthracite))
      g.add(box(0.56, 0.58, 0.012, M.black, 0, 0.82, 0.3))
      g.add(box(0.42, 0.3, 0.006, M.glass, 0, 0.92, 0.307))
      g.add(box(0.44, 0.02, 0.03, M.chrome, 0, 1.3, 0.32))
      raio = 0.45
      break
    }
    case "placa": {
      g.add(box(0.6, 0.86, 0.6, M.anthracite))
      g.add(box(0.62, 0.04, 0.62, M.counter, 0, 0.86, 0))
      g.add(box(0.58, 0.012, 0.5, M.glass, 0, 0.9, 0))
      for (const [x, z, r] of [[-0.13, -0.1, 0.1], [0.14, -0.1, 0.08], [-0.13, 0.12, 0.08], [0.14, 0.12, 0.1]] as const) {
        const c = new THREE.Mesh(new THREE.RingGeometry(r - 0.008, r, 32), M.darkGrey)
        c.rotation.x = -Math.PI / 2
        c.position.set(x, 0.914, z)
        g.add(c)
      }
      raio = 0.45
      break
    }
    case "exaustor": {
      // Telescópico, embutido no móvel superior por cima da placa: só se vê
      // a pala de vidro puxada para fora.
      g.add(box(0.58, 0.035, 0.3, M.steel, 0, 1.41, -0.02))
      g.add(box(0.58, 0.02, 0.03, M.glass, 0, 1.41, 0.14))
      altura = 2.1
      raio = 0.4
      break
    }
    case "microondas": {
      // Encastrado na coluna do forno, por cima dele (só a frente)
      g.add(box(0.56, 0.38, 0.012, M.black, 0, 1.42, 0.302))
      g.add(box(0.3, 0.22, 0.006, M.glass, -0.06, 1.5, 0.31))
      // A luz fica acima da do forno, para não se sobreporem
      altura = 2.38
      raio = 0.4
      break
    }
    case "loica": {
      // Integrada: frente igual aos móveis
      g.add(box(0.6, 0.86, 0.6, M.anthracite))
      g.add(box(0.62, 0.04, 0.62, M.counter, 0, 0.86, 0))
      g.add(box(0.6, 0.1, 0.005, M.darkGrey, 0, 0, 0.302))
      raio = 0.45
      break
    }
    case "roupa":
    case "secar": {
      altura = 0.85
      g.add(roundBox(0.6, 0.85, 0.6, 0.03, M.white))
      g.add(box(0.6, 0.12, 0.005, M.darkGrey, 0, 0.71, 0.302))
      drumDoor(g, M, 0.4, 0.3)
      raio = 0.45
      break
    }
    case "tv": {
      // Móvel baixo + televisor
      g.add(box(1.4, 0.42, 0.4, M.wood))
      const stand = box(0.3, 0.05, 0.2, M.black, 0, 0.42, 0)
      g.add(stand)
      g.add(box(0.05, 0.1, 0.05, M.black, 0, 0.47, 0))
      g.add(box(1.12, 0.66, 0.04, M.black, 0, 0.55, 0))
      const scr = box(1.08, 0.62, 0.005, M.screen, 0, 0.57, 0.021)
      scr.userData.screen = true
      g.add(scr)
      altura = 1.21
      raio = 0.75
      break
    }
    case "consola": {
      g.add(box(0.9, 0.42, 0.4, M.wood))
      g.add(box(0.3, 0.05, 0.27, M.black, -0.15, 0.42, 0))
      g.add(box(0.29, 0.005, 0.26, M.darkGrey, -0.15, 0.47, 0))
      // Comando
      g.add(box(0.15, 0.03, 0.09, M.black, 0.2, 0.42, 0.05))
      altura = 0.5
      raio = 0.5
      break
    }
    case "monitor": {
      // Monitor em cima da secretária (tampo a 0,76 m)
      g.add(box(0.22, 0.015, 0.16, M.black, 0, 0.76, -0.05))
      g.add(box(0.04, 0.16, 0.03, M.black, 0, 0.775, -0.08))
      g.add(box(0.6, 0.36, 0.03, M.black, 0, 0.9, -0.05))
      const scr = box(0.57, 0.33, 0.005, M.screen, 0, 0.915, -0.033)
      scr.userData.screen = true
      g.add(scr)
      altura = 1.26
      raio = 0.35
      break
    }
    case "bomba-calor": {
      // Termoacumulador com bomba de calor: depósito cilíndrico e unidade em cima
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.45, 32), M.white)
      tank.position.set(0, 0.725, 0)
      tank.castShadow = true
      g.add(tank)
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.38, 32), M.darkGrey)
      top.position.set(0, 1.64, 0)
      top.castShadow = true
      g.add(top)
      g.add(box(0.2, 0.08, 0.02, M.black, 0, 1.2, 0.3))
      altura = 1.83
      raio = 0.4
      break
    }
    case "bomba-agua": {
      // A bomba é submersível; aqui vê-se o autoclave de 200 L com o pressóstato
      const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.0, 28), M.pumpBlue)
      vaso.position.set(0, 0.62, 0)
      vaso.castShadow = true
      g.add(vaso)
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.pumpBlue)
      cap.position.set(0, 1.12, 0)
      g.add(cap)
      for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.add(box(0.03, 0.12, 0.03, M.darkGrey, x, 0, z))
      g.add(box(0.1, 0.1, 0.06, M.darkGrey, 0, 0.9, 0.3))
      altura = 1.4
      raio = 0.4
      break
    }
    case "ac": {
      // Unidade de parede, encostada à parede (atrás = -Z), a 0,85 m
      const body = roundBox(0.85, 0.28, 0.2, 0.06, M.white, 0, 0.85, 0)
      g.add(body)
      g.add(box(0.75, 0.015, 0.02, M.darkGrey, 0, 0.88, 0.1))
      altura = 1.13
      raio = 0.5
      break
    }
  }
  return { group: g, altura, raio }
}

// ---------- Mobília de contexto ----------

export type Movel = {
  tipo:
    | "cama"
    | "sofa"
    | "sofa-l"
    | "mesa"
    | "secretaria"
    | "bancada"
    | "lava-loica"
    | "superiores"
    | "estante"
    | "sanita"
    | "bide"
    | "murete"
    | "banheira"
    | "lavatorio"
    | "duche"
    | "painel"
    | "lareira"
    | "cortina"
    | "roupeiro"
    | "tampo"
    | "escada"
  x: number
  y: number
  rot?: number
  /** Comprimento (bancadas, estantes, roupeiros) ou largura da cama, em metros. */
  len?: number
  /** Roupeiro: centro do nicho da TV, a partir do meio, em metros (ao longo do comprimento). */
  nicho?: number
  cor?: "branco"
  /** Escada: largura total (os dois lanços) e se há lanço a subir a partir deste piso. */
  larg?: number
  sobe?: boolean
  /** Escada: um só lanço reto (sobe para -Z), sem parede a meio. */
  reto?: boolean
}

export function buildMovel(m: Movel, M: Mats): THREE.Group {
  const g = new THREE.Group()
  switch (m.tipo) {
    case "cama": {
      const w = m.len ?? 1.6
      g.add(box(w, 0.3, 2.0, M.wood, 0, 0, 0))
      g.add(box(w - 0.04, 0.2, 1.96, M.fabricLight, 0, 0.3, 0))
      g.add(box(w, 0.9, 0.06, M.wood, 0, 0, -1.0))
      if (w > 1.2) {
        g.add(roundBox(0.6, 0.12, 0.35, 0.05, M.pillow, -0.38, 0.5, -0.72))
        g.add(roundBox(0.6, 0.12, 0.35, 0.05, M.pillow, 0.38, 0.5, -0.72))
      } else g.add(roundBox(w - 0.25, 0.12, 0.35, 0.05, M.pillow, 0, 0.5, -0.72))
      g.add(box(w - 0.02, 0.04, 1.2, M.fabric, 0, 0.5, 0.35))
      break
    }
    case "roupeiro": {
      // Roupeiro de portas de correr em madeira escura (cortado a 1,3 m, como as paredes),
      // com nicho para a TV quando há "nicho"
      const len = m.len ?? 2
      const h = 1.3
      const d = 0.6
      const pieces: [number, number][] = []
      if (m.nicho !== undefined) {
        const n0 = m.nicho - 0.72
        const n1 = m.nicho + 0.72
        pieces.push([-len / 2, n0], [n1, len / 2])
        g.add(box(n1 - n0, 0.42, d, M.wardrobe, m.nicho, 0, 0))
        g.add(box(n1 - n0, 0.03, d - 0.1, M.wardrobe, m.nicho, 0.42, -0.05))
      } else pieces.push([-len / 2, len / 2])
      for (const [a, b] of pieces) {
        g.add(box(b - a, h, d, M.wardrobe, (a + b) / 2, 0, 0))
        const n = Math.max(1, Math.round((b - a) / 0.9))
        for (let i = 1; i < n; i++) g.add(box(0.012, h - 0.04, 0.005, M.chrome, a + ((b - a) * i) / n, 0.02, d / 2 + 0.003))
      }
      break
    }
    case "escada": {
      // Escada em U: lanços ao longo de Z (sobem para -Z), separados por uma parede
      // a meio. O lanço a nascente (+X) sobe até ao corte; o outro desce e vê-se
      // só como degraus no chão.
      const len = m.len ?? 2.4
      const w = m.larg ?? 2.4
      if (m.reto) {
        const n = 14
        const prof = len / n
        for (let i = 0; i < n; i++) {
          const h = ((i + 1) / n) * 1.05
          g.add(box(w, h, prof, i % 2 ? M.stair : M.stairLight, 0, 0, len / 2 - (i + 0.5) * prof))
        }
        break
      }
      const lw = w / 2 - 0.08
      const n = 12
      const prof = len / n
      for (let i = 0; i < n; i++) {
        const z = len / 2 - (i + 0.5) * prof
        if (m.sobe !== false) {
          const h = ((i + 1) / n) * 1.05
          g.add(box(lw, h, prof, i % 2 ? M.stair : M.stairLight, w / 4 + 0.04, 0, z))
        } else g.add(box(lw, 0.02, prof - 0.01, i % 2 ? M.stair : M.stairLight, w / 4 + 0.04, 0, z))
        g.add(box(lw, 0.02, prof - 0.01, i % 2 ? M.stairLight : M.stair, -w / 4 - 0.04, 0, z))
      }
      g.add(box(0.16, 1.1, len, M.white, 0, 0, 0))
      // Seta de descida no lanço de poente
      g.add(box(0.05, 0.03, len * 0.5, M.darkGrey, -w / 4 - 0.04, 0.02, 0))
      break
    }
    case "tampo": {
      // Tampo de secretária (0,7 m de fundo) com pés
      const len = m.len ?? 1.4
      const mat = m.cor === "branco" ? M.white : M.deskTop
      g.add(box(len, 0.03, 0.7, mat, 0, 0.73, 0))
      for (const x of [-len / 2 + 0.04, len / 2 - 0.04]) g.add(box(0.04, 0.73, 0.6, M.darkGrey, x, 0, 0))
      break
    }
    case "sofa": {
      g.add(box(2.2, 0.42, 0.9, M.fabric))
      g.add(box(2.2, 0.4, 0.22, M.fabric, 0, 0.42, -0.34))
      g.add(box(0.2, 0.22, 0.9, M.fabric, -1.0, 0.42, 0))
      g.add(box(0.2, 0.22, 0.9, M.fabric, 1.0, 0.42, 0))
      break
    }
    case "mesa": {
      g.add(box(1.8, 0.04, 0.9, M.wood, 0, 0.72, 0))
      for (const [x, z] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) g.add(box(0.05, 0.72, 0.05, M.wood, x, 0, z))
      for (const x of [-0.55, 0, 0.55]) {
        g.add(box(0.42, 0.45, 0.42, M.fabricLight, x, 0, -0.65))
        g.add(box(0.42, 0.45, 0.42, M.fabricLight, x, 0, 0.65))
      }
      break
    }
    case "secretaria": {
      g.add(box(1.4, 0.04, 0.7, M.wood, 0, 0.72, 0))
      g.add(box(0.04, 0.72, 0.66, M.wood, -0.68, 0, 0))
      g.add(box(0.04, 0.72, 0.66, M.wood, 0.68, 0, 0))
      g.add(box(0.55, 0.32, 0.02, M.black, 0, 0.9, -0.2))
      g.add(box(0.05, 0.14, 0.05, M.black, 0, 0.76, -0.22))
      g.add(box(0.48, 0.48, 0.48, M.darkGrey, 0, 0, 0.55))
      break
    }
    case "bancada": {
      const len = m.len ?? 1.2
      g.add(box(len, 0.86, 0.6, M.anthracite))
      g.add(box(len + 0.02, 0.04, 0.62, M.counter, 0, 0.86, 0))
      break
    }
    case "lava-loica": {
      const len = m.len ?? 0.9
      g.add(box(len, 0.86, 0.6, M.anthracite))
      g.add(box(len + 0.02, 0.04, 0.62, M.counter, 0, 0.86, 0))
      g.add(box(0.5, 0.005, 0.38, M.steel, 0, 0.9, 0))
      g.add(box(0.03, 0.3, 0.03, M.chrome, 0, 0.9, -0.24))
      g.add(box(0.03, 0.03, 0.18, M.chrome, 0, 1.18, -0.16))
      break
    }
    case "superiores": {
      // Móveis superiores em madeira, de 1,45 a 2,1 m, encostados à parede
      const len = m.len ?? 1.8
      g.add(box(len, 0.65, 0.35, M.veneer, 0, 1.45, -0.125))
      break
    }
    case "painel": {
      // Parede de destaque escura (até ao corte das paredes)
      const len = m.len ?? 1.6
      g.add(box(len, 1.1, 0.02, M.navy, 0, 0, 0))
      break
    }
    case "lareira": {
      // Peito de chaminé com recuperador
      g.add(box(1.3, 1.1, 0.45, M.white, 0, 0, 0))
      g.add(box(0.95, 0.6, 0.02, M.black, 0, 0.3, 0.225))
      g.add(box(0.75, 0.38, 0.01, M.fire, 0, 0.4, 0.236))
      g.add(box(1.0, 0.05, 0.12, M.darkGrey, 0, 0.25, 0.27))
      break
    }
    case "cortina": {
      const len = m.len ?? 3
      g.add(box(len, 1.08, 0.04, M.curtain, 0, 0, 0))
      break
    }
    case "sofa-l": {
      // Secção comprida ao longo de X (costas em -Z) e chaise na ponta +X
      const len = m.len ?? 3.2
      const fundo = 0.95
      g.add(box(len, 0.42, fundo, M.sofa, 0, 0, 0))
      g.add(box(len, 0.42, 0.22, M.sofa, 0, 0.42, -fundo / 2 + 0.11))
      g.add(box(0.2, 0.2, fundo, M.sofa, -len / 2 + 0.1, 0.42, 0))
      for (let i = 0; i < 3; i++) g.add(box(len / 3 - 0.04, 0.06, fundo - 0.25, M.sofa, -len / 3 + i * (len / 3), 0.42, 0.1))
      const ch = 1.7
      g.add(box(0.95, 0.42, ch, M.sofa, len / 2 - 0.475, 0, -fundo / 2 + ch / 2))
      break
    }
    case "estante": {
      const len = m.len ?? 1.6
      for (const y of [0, 0.5, 1.0, 1.5]) g.add(box(len, 0.03, 0.4, M.wood, 0, y, 0))
      g.add(box(0.03, 1.53, 0.4, M.wood, -len / 2, 0, 0))
      g.add(box(0.03, 1.53, 0.4, M.wood, len / 2, 0, 0))
      g.add(box(0.5, 0.4, 0.35, M.fabric, -0.4, 0.53, 0))
      g.add(box(0.4, 0.3, 0.35, M.counter, 0.3, 1.03, 0))
      break
    }
    case "sanita": {
      g.add(roundBox(0.38, 0.4, 0.55, 0.12, M.white))
      g.add(box(0.38, 0.4, 0.16, M.white, 0, 0.4, -0.2))
      break
    }
    case "murete": {
      // Murete do duche, à altura das paredes cortadas; len ao longo de Z
      g.add(box(m.larg ?? 0.2, 1.1, m.len ?? 1, M.white))
      break
    }
    case "bide": {
      g.add(roundBox(0.36, 0.4, 0.52, 0.12, M.white))
      break
    }
    case "lavatorio": {
      // len = largura do móvel (as plantas têm um de 0,9 m no r/c e um de 1,5 m no andar)
      const w = m.len ?? 0.7
      g.add(box(w, 0.8, 0.45, M.cabinet))
      g.add(box(w + 0.02, 0.06, 0.48, M.white, 0, 0.8, 0))
      break
    }
    case "banheira": {
      // Banheira normal: len = comprimento (ao longo de X), larg = largura
      const len = m.len ?? 1.6
      const w = m.larg ?? 0.75
      g.add(box(len, 0.55, w, M.white))
      const agua = new THREE.Mesh(new THREE.BoxGeometry(len - 0.16, 0.02, w - 0.16), M.glassPane)
      agua.position.y = 0.55
      g.add(agua)
      break
    }
    case "duche": {
      const d = m.len ?? 0.9
      g.add(box(d, 0.06, d, M.white))
      const glass = new THREE.MeshStandardMaterial({ color: "#cfe3ea", transparent: true, opacity: 0.25, roughness: 0.05 })
      g.add(box(d, 1.1, 0.01, glass, 0, 0.06, d / 2))
      break
    }
  }
  return g
}

// ---------- Texturas do chão ----------

const texCache = new Map<string, THREE.CanvasTexture>()

export function floorTexture(kind: "madeira" | "mosaico" | "cimento", theme: "light" | "dark"): THREE.CanvasTexture {
  const key = `${kind}:${theme}`
  const hit = texCache.get(key)
  if (hit) return hit
  const c = document.createElement("canvas")
  c.width = c.height = 256
  const ctx = c.getContext("2d")!
  const dark = theme === "dark"
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  if (kind === "madeira") {
    const base = dark ? [92, 72, 56] : [196, 160, 120]
    const rows = 8
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 200
      while (x < 256) {
        const len = 120 + rnd() * 140
        const v = (rnd() - 0.5) * 26
        ctx.fillStyle = `rgb(${base[0] + v},${base[1] + v * 0.8},${base[2] + v * 0.6})`
        ctx.fillRect(x, r * 32, len, 32)
        ctx.strokeStyle = `rgba(0,0,0,${dark ? 0.35 : 0.18})`
        ctx.lineWidth = 1
        ctx.strokeRect(x + 0.5, r * 32 + 0.5, len, 31)
        for (let i = 0; i < 5; i++) {
          ctx.strokeStyle = `rgba(0,0,0,${0.04 + rnd() * 0.05})`
          ctx.beginPath()
          const yy = r * 32 + 4 + rnd() * 24
          ctx.moveTo(x, yy)
          ctx.bezierCurveTo(x + len / 3, yy + 2, x + (2 * len) / 3, yy - 2, x + len, yy)
          ctx.stroke()
        }
        x += len
      }
    }
  } else if (kind === "mosaico") {
    ctx.fillStyle = dark ? "#55585c" : "#e9e9e6"
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = (rnd() - 0.5) * 10
        ctx.fillStyle = dark ? `rgb(${70 + v},${72 + v},${76 + v})` : `rgb(${236 + v},${235 + v},${231 + v})`
        ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
      }
  } else {
    ctx.fillStyle = dark ? "#4a4846" : "#cfcac2"
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`
      ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  texCache.set(key, t)
  return t
}
