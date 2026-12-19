import { test } from "node:test"
import assert from "node:assert/strict"
import {
  alertas,
  consumoAnormal,
  diasParado,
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

test("dados de exemplo: só os alertas pensados, em qualquer dia da semana", () => {
  for (let d = 0; d < 7; d++) {
    const hoje = new Date(2026, 11, 14 + d, 12)
    const ids = alertas(sampleAppliances(hoje)).map((a) => a.id).sort()
    assert.deepEqual(ids, ["frigorifico", "impressora", "secar"], hoje.toDateString())
  }
})

test("dados de exemplo: a máquina de secar está parada há 6 dias", () => {
  const secar = sampleAppliances(new Date(2026, 11, 19)).find((a) => a.id === "secar")!
  assert.equal(diasParado(secar.diario), 6)
})
