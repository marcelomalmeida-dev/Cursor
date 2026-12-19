export type NomePlanta = {
  id: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
  texto: string
}

type AparelhoNome = { id: string; nome: string; divisao: string; x: number; y: number; r: number }
type RoomBox = { id: string; x: number; y: number; w: number; h: number; nome?: string; consumo?: string }
type Caixa = { left: number; right: number; top: number; bottom: number }

const LED_PX = 7
const FOLGA_LED_PX = 6
const MARGEM = 2

/** Raio e centro do LED da divisão na planta: 7 px no ecrã, logo a seguir ao nome. */
export function ledPlanta(input: { x: number; larguraNome: number; escala: number }) {
  const r = LED_PX / 2 / input.escala
  return { cx: input.x + input.larguraNome + FOLGA_LED_PX / input.escala + r, r }
}

function largura(nome: string) {
  return nome.length * 12
}

function caixa(n: NomePlanta): Caixa {
  const w = largura(n.texto)
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22, bottom: n.y + 2 }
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
  const grupos = new Map<string, string[]>()
  for (const a of input.aparelhos) {
    const k = `${Math.round(a.x / 30)},${Math.round(a.y / 30)}`
    grupos.set(k, [...(grupos.get(k) ?? []), a.id])
  }
  const rooms = new Map(input.rooms.map((r) => [r.id, r]))
  const proibidas = reservadas(input.rooms)
  const postos: NomePlanta[] = []

  for (const a of input.aparelhos) {
    const g = grupos.get(`${Math.round(a.x / 30)},${Math.round(a.y / 30)}`)!
    const i = g.indexOf(a.id)
    const cx = a.x + (i - (g.length - 1) / 2) * 40
    const cima = g.length > 1 && i % 2 === 1
    const anchor: NomePlanta["anchor"] = a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle"
    const room = rooms.get(a.divisao)
    const w = largura(a.nome)

    // A zona do nome: a divisão do aparelho, dentro do quadro.
    const zona: Caixa = {
      left: Math.max(0, room ? room.x : 0),
      right: Math.min(input.viewW, room ? room.x + room.w : input.viewW),
      top: Math.max(0, room ? room.y : 0),
      bottom: Math.min(input.viewH, room ? room.y + room.h : input.viewH),
    }

    const abaixo = a.y + a.r + 15
    const acima = a.y - a.r - 7
    const fundo = room ? room.y + room.h - 8 : abaixo
    const linhas = [cima ? acima : abaixo, cima ? abaixo : acima]
    const fora = [abaixo + 8, abaixo + 16, abaixo + 26, acima - 26, abaixo + 52, abaixo + 78, fundo, fundo - 28, fundo - 56]
    const lado = a.y + 7

    // Se o nome saía da divisão, desliza para dentro dela.
    const dentroDaZona = (nome: NomePlanta): NomePlanta => {
      const c = caixa(nome)
      const minLeft = zona.left + MARGEM
      const maxLeft = zona.right - MARGEM - w
      if (maxLeft < minLeft || (c.left >= minLeft && c.left <= maxLeft)) return nome
      return { ...nome, x: Math.min(Math.max(c.left, minLeft), maxLeft), anchor: "start" }
    }
    const candidatos = [
      ...linhas.map((y) => dentroDaZona({ id: a.id, x: cx, y, anchor, texto: a.nome })),
      dentroDaZona({ id: a.id, x: cx + a.r + 10, y: lado, anchor: "start", texto: a.nome }),
      dentroDaZona({ id: a.id, x: cx - a.r - 10, y: lado, anchor: "end", texto: a.nome }),
      ...fora.map((y) => dentroDaZona({ id: a.id, x: cx, y, anchor, texto: a.nome })),
    ]

    const cabe = (n: NomePlanta) => {
      const c = caixa(n)
      return c.left >= zona.left && c.right <= zona.right && c.top >= zona.top && n.y <= zona.bottom
    }
    const livre = (n: NomePlanta) => {
      const c = caixa(n)
      return !proibidas.some((p) => cruzaCaixa(c, p)) && !postos.some((p) => cruzaCaixa(caixa(p), c))
    }
    postos.push(candidatos.find((n) => cabe(n) && livre(n)) ?? candidatos.find(cabe) ?? candidatos[0])
  }
  return postos
}
