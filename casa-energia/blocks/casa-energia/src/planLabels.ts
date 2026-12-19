export type NomePlanta = {
  id: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
  texto: string
}

type AparelhoNome = { id: string; nome: string; divisao: string; x: number; y: number; r: number }
type RoomBox = { id: string; x: number; y: number; w: number; h: number }

function largura(nome: string) {
  return nome.length * 12
}

function caixa(n: NomePlanta) {
  const w = largura(n.texto)
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22, bottom: n.y + 2 }
}

function cruzam(a: NomePlanta, b: NomePlanta) {
  const A = caixa(a)
  const B = caixa(b)
  return A.left < B.right && A.right > B.left && A.top < B.bottom && A.bottom > B.top
}

function dentro(n: NomePlanta, viewW: number, viewH: number) {
  const c = caixa(n)
  return c.left >= 0 && c.right <= viewW && c.top >= 0 && c.bottom <= viewH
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
  const postos: NomePlanta[] = []

  for (const a of input.aparelhos) {
    const g = grupos.get(`${Math.round(a.x / 30)},${Math.round(a.y / 30)}`)!
    const i = g.indexOf(a.id)
    const dx = (i - (g.length - 1) / 2) * 40
    const cima = g.length > 1 && i % 2 === 1
    const cx = a.x + dx
    let below = !cima && a.y < input.contorno.y + input.contorno.h - 90
    let anchor: NomePlanta["anchor"] = a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle"
    let x = cx
    let y = below ? a.y + a.r + 15 : a.y - a.r - 7
    let nome: NomePlanta = { id: a.id, x, y, anchor, texto: a.nome }

    if (!dentro(nome, input.viewW, input.viewH)) {
      const room = rooms.get(a.divisao)
      if (room) {
        const esquerda = a.x < room.x + room.w / 2
        anchor = esquerda ? "start" : "end"
        x = esquerda ? room.x + 8 : room.x + room.w - 8
        y = a.y < room.y + room.h / 2 ? room.y + 18 : room.y + room.h - 8
        nome = { id: a.id, x, y, anchor, texto: a.nome }
      }
    }

    if (postos.some((p) => cruzam(p, nome))) {
      below = true
      y = a.y + a.r + 15
      nome = { id: a.id, x: cx, y, anchor: a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle", texto: a.nome }
      if (!dentro(nome, input.viewW, input.viewH)) {
        const room = rooms.get(a.divisao)
        if (room) {
          const esquerda = a.x < room.x + room.w / 2
          nome = {
            id: a.id,
            x: esquerda ? room.x + 8 : room.x + room.w - 8,
            y: room.y + room.h - 8,
            anchor: esquerda ? "start" : "end",
            texto: a.nome,
          }
        }
      }
    }
    postos.push(nome)
  }
  return postos
}