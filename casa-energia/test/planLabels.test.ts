import { test } from "node:test"
import assert from "node:assert/strict"
import { nomesPlanta } from "../blocks/casa-energia/src/planLabels.ts"

const room = { id: "cave-wc", x: 725, y: 470, w: 245, h: 130 }

function caixa(n: { x: number; y: number; anchor: string; texto: string }) {
  const w = n.texto.length * 12
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22, bottom: n.y }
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