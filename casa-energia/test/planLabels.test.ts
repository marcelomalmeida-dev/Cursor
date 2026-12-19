import { test } from "node:test"
import assert from "node:assert/strict"
import { ledPlanta, nomesPlanta } from "../blocks/casa-energia/src/planLabels.ts"

const room = { id: "cave-wc", x: 725, y: 470, w: 245, h: 130 }

function caixa(n: { x: number; y: number; anchor: string; texto: string; tam?: number }) {
  const w = n.texto.length * 12 * (n.tam ?? 1)
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22 * (n.tam ?? 1), bottom: n.y }
}

function cruzam(a: ReturnType<typeof caixa>, b: ReturnType<typeof caixa>) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

test("dois nomes da zona técnica não se cruzam e ficam dentro do quadro", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "bomba-calor", nome: "Bomba de calor (AQS)", divisao: "cave-wc", x: 930, y: 522, r: 16 },
      { id: "bomba-agua", nome: "Bomba de água", divisao: "cave-wc", x: 845, y: 572, r: 12 },
    ],
    rooms: [room],
    viewW: 1020,
    viewH: 652,
    contorno: { x: 18, y: 18, w: 982, h: 612 },
  })
  assert.equal(nomes.length, 2)
  const [a, b] = nomes.map(caixa)
  assert.equal(cruzam(a, b), false)
  for (const c of [a, b]) {
    assert.ok(c.left >= 0 && c.right <= 1020)
    assert.ok(c.top >= 0 && c.bottom <= 652)
  }
})

test("placa e exaustor no mesmo sítio ficam um por cima e outro por baixo", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "placa", nome: "Placa", divisao: "cozinha", x: 78, y: 137, r: 14 },
      { id: "exaustor", nome: "Exaustor", divisao: "cozinha", x: 78, y: 137, r: 10 },
    ],
    rooms: [{ id: "cozinha", x: 48, y: 47, w: 377, h: 551 }],
    viewW: 1020,
    viewH: 1090,
    contorno: { x: 18, y: 18, w: 982, h: 1057 },
  })
  const ys = nomes.map((n) => n.y)
  assert.ok(ys[0] < 137 && ys[1] > 137 || ys[1] < 137 && ys[0] > 137)
})

const zona = { id: "cave-wc", nome: "Zona técnica", consumo: "12,3 kWh", x: 725, y: 470, w: 245, h: 130 }
const despensa = { id: "despensa", nome: "Despensa", consumo: "30,1 kWh", x: 432, y: 47, w: 268, h: 203 }

function titulo(r: { x: number; y: number; nome: string }) {
  return { left: r.x + 14, right: r.x + 14 + r.nome.length * 15, top: r.y + 8, bottom: r.y + 38 }
}
function consumo(r: { x: number; y: number; consumo: string }) {
  return { left: r.x + 14, right: r.x + 14 + r.consumo.length * 13, top: r.y + 32, bottom: r.y + 56 }
}

test("o nome da bomba de calor não cobre o título nem o consumo da zona técnica", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "bomba-calor", nome: "Bomba de calor (AQS)", divisao: "cave-wc", x: 930, y: 522, r: 16 },
      { id: "bomba-agua", nome: "Bomba de água", divisao: "cave-wc", x: 845, y: 572, r: 12 },
    ],
    rooms: [zona],
    viewW: 1020,
    viewH: 652,
    contorno: { x: 18, y: 18, w: 982, h: 612 },
  })
  const [calor, agua] = nomes.map(caixa)
  for (const c of [calor, agua]) {
    assert.equal(cruzam(c, titulo(zona)), false)
    assert.equal(cruzam(c, consumo(zona)), false)
    assert.ok(c.left >= zona.x && c.right <= zona.x + zona.w)
    assert.ok(c.top >= zona.y && c.bottom <= zona.y + zona.h)
  }
  assert.equal(cruzam(calor, agua), false)
})

test("o nome da máquina de secar fica dentro da despensa", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "roupa", nome: "Máquina de lavar roupa", divisao: "despensa", x: 670, y: 168, r: 18 },
      { id: "secar", nome: "Máquina de secar roupa", divisao: "despensa", x: 670, y: 105, r: 18 },
    ],
    rooms: [despensa],
    viewW: 1020,
    viewH: 1090,
    contorno: { x: 18, y: 18, w: 982, h: 1057 },
  })
  const caixas = nomes.map(caixa)
  for (const c of caixas) {
    assert.ok(c.left >= despensa.x && c.right <= despensa.x + despensa.w, `${c.left}..${c.right}`)
    assert.ok(c.top >= despensa.y && c.bottom <= despensa.y + despensa.h)
    assert.equal(cruzam(c, titulo(despensa)), false)
    assert.equal(cruzam(c, consumo(despensa)), false)
  }
  assert.equal(cruzam(caixas[0], caixas[1]), false)
})

test("o LED da planta mede 7 px no ecrã e fica logo a seguir ao nome, sem o cobrir", () => {
  for (const escala of [0.4, 0.53, 0.9]) {
    const led = ledPlanta({ x: 62, larguraNome: 180, escala })
    assert.ok(Math.abs(led.r * 2 * escala - 7) < 1e-9)
    const folga = (led.cx - led.r - (62 + 180)) * escala
    assert.ok(folga >= 4 && folga <= 8, `folga ${folga}px`)
  }
})

function cruzaCirculo(c: ReturnType<typeof caixa>, m: { x: number; y: number; r: number }) {
  const px = Math.min(Math.max(m.x, c.left), c.right)
  const py = Math.min(Math.max(m.y, c.top), c.bottom)
  return (px - m.x) ** 2 + (py - m.y) ** 2 < m.r ** 2
}

test("nenhum nome de aparelho cobre o seu marcador nem o de outro aparelho", () => {
  const marcadores = [
    { id: "bomba-calor", nome: "Bomba de calor (AQS)", x: 930, y: 522, r: 16 },
    { id: "bomba-agua", nome: "Bomba de água", x: 845, y: 572, r: 12 },
  ]
  const nomes = nomesPlanta({
    aparelhos: marcadores.map((m) => ({ ...m, divisao: "cave-wc" })),
    rooms: [zona],
    viewW: 1020,
    viewH: 652,
    contorno: { x: 18, y: 18, w: 982, h: 612 },
  })
  nomes.forEach((n, i) => {
    const c = caixa(n)
    for (const m of marcadores) {
      assert.equal(cruzaCirculo(c, m), false, `${marcadores[i].nome} cobre o marcador de ${m.nome}`)
    }
    assert.ok(c.left >= zona.x && c.right <= zona.x + zona.w)
    assert.ok(c.top >= zona.y && c.bottom <= zona.y + zona.h)
    assert.equal(cruzam(c, titulo(zona)), false)
    assert.equal(cruzam(c, consumo(zona)), false)
  })
  assert.equal(cruzam(caixa(nomes[0]), caixa(nomes[1])), false)
})
