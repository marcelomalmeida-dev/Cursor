export type NomePlanta = {
  id: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
  texto: string
  /** Fator do tamanho da letra (1 = 22 px); só encolhe quando a divisão não tem espaço. */
  tam?: number
}

type AparelhoNome = { id: string; nome: string; divisao: string; x: number; y: number; r: number }
type RoomBox = { id: string; x: number; y: number; w: number; h: number; nome?: string; consumo?: string }
type Caixa = { left: number; right: number; top: number; bottom: number }

const LED_PX = 7
const FOLGA_LED_PX = 6
const MARGEM = 2
const BORDA = 4

/** Raio e centro do LED da divisão na planta: 7 px no ecrã, logo a seguir ao nome. */
export function ledPlanta(input: { x: number; larguraNome: number; escala: number }) {
  const r = LED_PX / 2 / input.escala
  return { cx: input.x + input.larguraNome + FOLGA_LED_PX / input.escala + r, r }
}

const TAMANHOS = [1, 0.9, 0.8, 0.72, 0.65]
const FOLGA_MARCADOR = 2

function largura(nome: string, tam = 1) {
  return nome.length * 12 * tam
}

function caixa(n: NomePlanta): Caixa {
  const tam = n.tam ?? 1
  const w = largura(n.texto, tam)
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22 * tam, bottom: n.y + 2 * tam }
}

function cruzaCirculo(c: Caixa, m: { x: number; y: number; r: number }) {
  const px = Math.min(Math.max(m.x, c.left), c.right)
  const py = Math.min(Math.max(m.y, c.top), c.bottom)
  return (px - m.x) ** 2 + (py - m.y) ** 2 < m.r ** 2
}

function distancia(c: Caixa, p: { x: number; y: number }) {
  return Math.hypot(p.x - Math.min(Math.max(p.x, c.left), c.right), p.y - Math.min(Math.max(p.y, c.top), c.bottom))
}

function cruzaCaixa(a: Caixa, b: Caixa) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/** Título e consumo das divisões: nenhum nome de aparelho os pode cobrir. */
function reservadas(rooms: RoomBox[]): Caixa[] {
  const caixas: Caixa[] = []
  for (const r of rooms) {
    if (r.nome) {
      // a margem à direita é o espaço do LED
      caixas.push({ left: r.x + 14, right: r.x + 14 + r.nome.length * 15 + 24, top: r.y + 8, bottom: r.y + 38 })
    }
    if (r.consumo) {
      caixas.push({ left: r.x + 14, right: r.x + 14 + r.consumo.length * 13, top: r.y + 32, bottom: r.y + 56 })
    }
  }
  return caixas
}

export function nomesPlanta(input: {
  aparelhos: AparelhoNome[]
  rooms: RoomBox[]
  viewW: number
  viewH: number
  contorno: { x: number; y: number; w: number; h: number }
}): NomePlanta[] {
  const chave = (a: AparelhoNome) => `${Math.round(a.x / 30)},${Math.round(a.y / 30)}`
  const grupos = new Map<string, string[]>()
  for (const a of input.aparelhos) grupos.set(chave(a), [...(grupos.get(chave(a)) ?? []), a.id])
  const centroX = (a: AparelhoNome) => {
    const g = grupos.get(chave(a))!
    return a.x + (g.indexOf(a.id) - (g.length - 1) / 2) * 40
  }
  const rooms = new Map(input.rooms.map((r) => [r.id, r]))
  const proibidas = reservadas(input.rooms)
  const marcadores = input.aparelhos.map((a) => ({ x: centroX(a), y: a.y, r: a.r + FOLGA_MARCADOR }))
  const postos = new Map<string, NomePlanta>()

  const zonaDe = (a: AparelhoNome): Caixa => {
    const room = rooms.get(a.divisao)
    return {
      left: Math.max(0, room ? room.x : 0),
      right: Math.min(input.viewW, room ? room.x + room.w : input.viewW),
      top: Math.max(0, room ? room.y : 0),
      bottom: Math.min(input.viewH, room ? room.y + room.h : input.viewH),
    }
  }

  const candidatosDe = (a: AparelhoNome, tam: number): NomePlanta[] => {
    const g = grupos.get(chave(a))!
    const i = g.indexOf(a.id)
    const cx = centroX(a)
    const cima = g.length > 1 && i % 2 === 1
    const anchor: NomePlanta["anchor"] = a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle"
    const zona = zonaDe(a)
    const w = largura(a.nome, tam)

    const abaixo = a.y + a.r + 15
    const acima = a.y - a.r - 7
    const linhas = [cima ? acima : abaixo, cima ? abaixo : acima]
    const lado = a.y + 7

    // Se o nome saía da divisão, desliza para dentro dela.
    const dentroDaZona = (nome: NomePlanta): NomePlanta => {
      const c = caixa(nome)
      const minLeft = zona.left + MARGEM
      const maxLeft = zona.right - MARGEM - w
      if (maxLeft < minLeft || (c.left >= minLeft && c.left <= maxLeft)) return nome
      return { ...nome, x: Math.min(Math.max(c.left, minLeft), maxLeft), anchor: "start" }
    }
    const novo = (x: number, y: number, an: NomePlanta["anchor"]) => dentroDaZona({ id: a.id, x, y, anchor: an, texto: a.nome, tam })
    const candidatos = [
      ...linhas.map((y) => novo(cx, y, anchor)),
      novo(cx + a.r + 10, lado, "start"),
      novo(cx - a.r - 10, lado, "end"),
    ]

    // Procura geral: qualquer linha da divisão, o mais perto possível do marcador.
    const livres: NomePlanta[] = []
    const folga = a.r + FOLGA_MARCADOR + 4
    for (let y = zona.top + 22 * tam; y <= zona.bottom; y += 2) {
      for (const [x, an] of [
        [cx, "middle"],
        [cx - folga, "end"],
        [cx + folga, "start"],
        [zona.left + MARGEM, "start"],
        [zona.right - MARGEM, "end"],
      ] as const) {
        livres.push(novo(x, y, an))
      }
    }
    const perto = (n: NomePlanta) => distancia(caixa(n), { x: cx, y: a.y })
    livres.sort((p, q) => perto(p) - perto(q))
    return tam === 1 ? [...candidatos, ...livres] : livres
  }

  const cabe = (a: AparelhoNome, n: NomePlanta) => {
    const zona = zonaDe(a)
    const c = caixa(n)
    return c.left >= zona.left && c.right <= zona.right && c.top >= zona.top && c.bottom <= zona.bottom - BORDA
  }
  // O nome tem de ficar mais perto do seu marcador do que do de qualquer outro aparelho da divisão.
  const doSeuMarcador = (a: AparelhoNome, n: NomePlanta, folga: number) => {
    const c = caixa(n)
    const meu = distancia(c, { x: centroX(a), y: a.y })
    return input.aparelhos.every(
      (o) => o.id === a.id || o.divisao !== a.divisao || meu < folga * distancia(c, { x: centroX(o), y: o.y }),
    )
  }
  const livre = (n: NomePlanta, ocupados: NomePlanta[]) => {
    const c = caixa(n)
    return (
      !proibidas.some((p) => cruzaCaixa(c, p)) &&
      !marcadores.some((m) => cruzaCirculo(c, m)) &&
      !ocupados.some((p) => cruzaCaixa(caixa(p), c))
    )
  }

  const porDivisao = new Map<string, AparelhoNome[]>()
  for (const a of input.aparelhos) porDivisao.set(a.divisao, [...(porDivisao.get(a.divisao) ?? []), a])

  for (const lista of porDivisao.values()) {
    let escolhido: NomePlanta[] | null = null
    // Primeiro com margem clara; depois só mais perto do que qualquer outro; por fim sem exigência.
    for (const folga of [0.8, 1, null]) {
      for (const tam of TAMANHOS) {
        const tentativa: NomePlanta[] = []
        const ocupados = () => [...postos.values(), ...tentativa]
        for (const a of lista) {
          const n = candidatosDe(a, tam).find((c) => cabe(a, c) && livre(c, ocupados()) && (folga === null || doSeuMarcador(a, c, folga)))
          if (!n) break
          tentativa.push(n)
        }
        if (tentativa.length === lista.length) {
          escolhido = tentativa
          break
        }
      }
      if (escolhido) break
    }
    if (escolhido) {
      for (const n of escolhido) postos.set(n.id, n)
      continue
    }
    for (const a of lista) {
      const candidatos = candidatosDe(a, 1)
      postos.set(a.id, candidatos.find((c) => cabe(a, c) && !proibidas.some((p) => cruzaCaixa(caixa(c), p))) ?? candidatos.find((c) => cabe(a, c)) ?? candidatos[0])
    }
  }
  return input.aparelhos.map((a) => postos.get(a.id)!)
}
