import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { nameParts, euro, rangeYear, tripLine } from "../blocks/next-trip/src/text.ts"

describe("euro", () => {
  it("leaves out the cents only when there are none", () => {
    assert.equal(euro(1200), "1.200 €")
    assert.equal(euro(62.5), "62,50 €")
    assert.equal(euro(0), "0 €")
  })
})

describe("rangeYear", () => {
  it("says each month and year once", () => {
    assert.equal(rangeYear("2027-05-06", "2027-05-12"), "6 a 12 mai 2027")
    assert.equal(rangeYear("2027-04-30T10:00:00", "2027-05-02"), "30 abr a 2 mai 2027")
    assert.equal(rangeYear("2026-12-30", "2027-01-02"), "30 dez 2026 a 2 jan 2027")
  })

  it("copes with one date or none", () => {
    assert.equal(rangeYear("2027-05-06", null), "6 mai 2027")
    assert.equal(rangeYear(null, null), "Sem datas")
  })
})

describe("tripLine", () => {
  it("adds days and people when they are known", () => {
    assert.equal(tripLine({ start: "2027-05-06", end: "2027-05-12", people: 3 }), "6 a 12 mai 2027 · 7 dias · 3 pessoas")
    assert.equal(tripLine({ start: "2027-05-06", end: null, people: null }), "6 mai 2027")
  })
})

describe("nameParts", () => {
  it("splits what is in brackets or after a dash into a second line", () => {
    assert.deepEqual(nameParts("Museu do Mar (Porto antigo)"), { main: "Museu do Mar", detail: "Porto antigo" })
    assert.deepEqual(nameParts("Desfile — Praça Central"), { main: "Desfile", detail: "Praça Central" })
    assert.deepEqual(nameParts("Passe de comboio (Domingo — Montanha)"), {
      main: "Passe de comboio",
      detail: "Domingo — Montanha",
    })
  })

  it("leaves other names whole", () => {
    assert.deepEqual(nameParts("Saint-Jean-de-Luz"), { main: "Saint-Jean-de-Luz", detail: null })
    assert.deepEqual(nameParts("(por decidir)"), { main: "(por decidir)", detail: null })
    assert.deepEqual(nameParts("Casa (azul) do porto"), { main: "Casa (azul) do porto", detail: null })
    assert.deepEqual(nameParts("  "), { main: "", detail: null })
  })
})
