import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { inclusiveDays } from "../shared/dates.ts"
import { tripStatus } from "../shared/tripStatus.ts"

describe("tripStatus", () => {
  it("counts down future trips", () => {
    const status = tripStatus("2027-04-21", "2027-04-27", "2026-12-25")
    assert.equal(status.phase, "future")
    assert.equal(status.label, "Faltam 117 dias")
    assert.equal(status.dayCount, 7)
  })

  it("shows day X of N while ongoing", () => {
    const status = tripStatus("2026-12-23", "2026-12-27", "2026-12-25")
    assert.equal(status.phase, "ongoing")
    assert.equal(status.label, "Dia 3 de 5")
  })

  it("marks past trips as Concluída", () => {
    const status = tripStatus("2026-02-20", "2026-02-24", "2026-12-25")
    assert.equal(status.phase, "past")
    assert.equal(status.label, "Concluída")
  })

  it("falls back when Data is empty", () => {
    const status = tripStatus(null, null, "2026-12-25")
    assert.equal(status.phase, "empty")
    assert.equal(status.label, "Sem datas")
  })
})

describe("inclusiveDays", () => {
  it("counts both ends", () => {
    assert.equal(inclusiveDays("2027-04-21", "2027-04-27"), 7)
    assert.equal(inclusiveDays("2027-02-14", null), 1)
    assert.equal(inclusiveDays(null, null), null)
  })
})
