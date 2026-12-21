import { test } from "node:test"
import assert from "node:assert/strict"
import { euro, kwh, setFormatLang, tarifaFmt } from "../blocks/casa-energia/src/format.ts"
import { alertaTexto, aparelhoNome, divisaoNome, idsAparelho, idsDivisao, notaTexto, pisoNome } from "../blocks/casa-energia/src/i18n.ts"
import { alertas, fatiasDivisao, maiorSubida, mediaSemana, porPiso } from "../blocks/casa-energia/src/model.ts"
import { ROOMS, sampleAppliances } from "../blocks/casa-energia/src/sample.ts"

test("cada divisão e aparelho da amostra tem nome em inglês", () => {
  const divs = new Set(idsDivisao())
  const aps = new Set(idsAparelho())
  for (const r of ROOMS) assert.ok(divs.has(r.id), r.id)
  const lista = sampleAppliances(new Date("2026-12-20T12:00:00"))
  for (const a of lista) {
    assert.ok(aps.has(a.id), a.id)
    assert.notEqual(aparelhoNome("en", a.id, a.nome), "")
    if (a.nota) assert.ok(notaTexto("en", a.id, a.nota))
  }
  assert.equal(divisaoNome("en", "quarto2", "Escritório"), "Office")
  assert.equal(divisaoNome("pt", "quarto2", "Escritório"), "Escritório")
  assert.equal(pisoNome("en", "rc"), "Ground floor")
  assert.equal(aparelhoNome("en", "frigorifico", "Frigorífico"), "Fridge")
})

test("alertas traduzem o mesmo código", () => {
  const lista = sampleAppliances(new Date("2026-12-20T12:00:00"))
  const als = alertas(lista)
  assert.deepEqual(als.map((a) => a.id).sort(), ["frigorifico", "ps4"])
  const fridge = als.find((a) => a.id === "frigorifico")!
  const ps4 = als.find((a) => a.id === "ps4")!
  assert.match(alertaTexto("pt", fridge), /acima do normal/)
  assert.match(alertaTexto("en", fridge), /above normal/)
  assert.equal(alertaTexto("en", ps4), "the plug is not responding")
})

test("números seguem o idioma", () => {
  setFormatLang("pt")
  assert.equal(kwh(7.3), "7,3 kWh")
  assert.match(euro(53.28), /53,28/)
  assert.equal(tarifaFmt(0.1622), "0,1622")
  setFormatLang("en")
  assert.equal(kwh(7.3), "7.3 kWh")
  assert.match(euro(53.28), /53\.28/)
  assert.equal(tarifaFmt(0.1622), "0.1622")
  setFormatLang("pt")
})

test("análise reparte o consumo e compara a semana", () => {
  const hoje = new Date("2026-12-20T12:00:00") // domingo
  const lista = sampleAppliances(hoje)
  const pisos = porPiso(lista, ROOMS, 7)
  const soma = pisos.reduce((s, f) => s + f.kwh, 0)
  assert.ok(soma > 0)
  assert.ok(Math.abs(pisos.reduce((s, f) => s + f.parte, 0) - 1) < 1e-9)
  const divs = fatiasDivisao(lista, ROOMS, 7)
  assert.ok(divs.length > 3)
  assert.ok(divs[0].kwh >= divs[1].kwh)
  const semana = mediaSemana(lista, hoje)
  assert.ok(semana.uteis > 0)
  assert.ok(semana.fimSemana > 0)
  const subida = maiorSubida(lista, 7)
  assert.ok(subida)
  assert.ok(subida!.delta > 0)
})
