import { test } from "node:test"
import assert from "node:assert/strict"
import {
  alertas,
  consumoAnormal,
  diasParado,
  estadoDivisao,
  kwhPeriodo,
  raio,
  variacao,
} from "../blocks/casa-energia/src/model.ts"
import { sampleAppliances } from "../blocks/casa-energia/src/sample.ts"

test("kwhPeriodo soma o período atual e o anterior", () => {
  const d = [1, 1, 1, 2, 2, 2]
  assert.equal(kwhPeriodo(d, 3), 6)
  assert.equal(kwhPeriodo(d, 3, 1), 3)
  assert.equal(kwhPeriodo(d, 1), 2)
  assert.equal(kwhPeriodo(d, 4, 1), 2) // só os 2 dias que existem
  assert.equal(kwhPeriodo(d, 6, 1), 0)
})

test("variacao sem base devolve null", () => {
  assert.equal(variacao(5, 0), null)
  assert.equal(variacao(6, 4), 0.5)
})

test("diasParado conta os zeros do fim", () => {
  assert.equal(diasParado([1, 0, 2, 0, 0]), 2)
  assert.equal(diasParado([1, 2]), 0)
})

test("consumoAnormal apanha uma subida sustentada e ignora uso ocasional", () => {
  const base = Array(27).fill(1)
  const semana = Array.from({ length: 30 }, (_, i) => ((i % 7) >= 5 ? 2 : 1))
  assert.equal(consumoAnormal(semana), null) // fins de semana mais altos não contam
  assert.ok((consumoAnormal([...base, 1.5, 1.5, 1.5]) ?? 0) > 0.4)
  assert.equal(consumoAnormal([...base, 1.1, 1.1, 1.1]), null)
  assert.equal(consumoAnormal([...base, 3, 0, 3]), null)
})

test("raio cresce com a raiz do consumo, dentro dos limites", () => {
  assert.equal(raio(0, 10), 9)
  assert.equal(raio(10, 10), 22)
  assert.ok(raio(2.5, 10) > 9 && raio(2.5, 10) < 22)
})

test("só os alertas pensados, em qualquer dia da semana", () => {
  for (let d = 0; d < 7; d++) {
    const hoje = new Date(2026, 11, 14 + d, 12)
    const ids = alertas(sampleAppliances(hoje)).map((a) => a.id).sort()
    assert.deepEqual(ids, ["frigorifico", "ps4"], hoje.toDateString())
  }
})

test("a máquina de secar (nova) não está parada", () => {
  const secar = sampleAppliances(new Date(2026, 11, 19)).find((a) => a.id === "secar")!
  assert.equal(diasParado(secar.diario) < 4, true)
  assert.equal(secar.estado, "espera")
})

function ap(id: string, divisao: string, estado: "ligado" | "espera" | "sem-sinal" | "avariado") {
  return {
    id,
    nome: id,
    divisao,
    x: 0,
    y: 0,
    potencia: 1,
    agora: 0,
    estado,
    diario: [1],
  }
}

test("estado da divisão: avaria ganha à falta de sinal", () => {
  assert.equal(estadoDivisao([ap("a", "despensa", "avariado"), ap("b", "despensa", "sem-sinal")], "despensa"), "avariado")
  assert.equal(estadoDivisao([ap("a", "sala", "sem-sinal"), ap("b", "sala", "ligado")], "sala"), "sem-sinal")
  assert.equal(estadoDivisao([ap("a", "cozinha", "ligado"), ap("b", "cozinha", "espera")], "cozinha"), null)
  assert.equal(estadoDivisao([ap("a", "sala", "avariado")], "despensa"), null)
})

test("nos dados da casa, a Despensa já não fica avariada e a Sala continua sem sinal", () => {
  const lista = sampleAppliances(new Date(2026, 11, 19))
  assert.equal(estadoDivisao(lista, "despensa"), null)
  assert.equal(estadoDivisao(lista, "sala"), "sem-sinal")
  assert.equal(estadoDivisao(lista, "hall"), null)
})
