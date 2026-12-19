import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  paceAtDay,
  paceProfile,
} from "../blocks/finance-analytics/src/budgetSplit.ts"
import type { MoneyRow } from "../blocks/finance-analytics/src/types.ts"

function row(date: string, valor: number): MoneyRow {
  return { id: date, date, label: "x", valor }
}

describe("paceProfile", () => {
  it("falls back to linear without history", () => {
    const p = paceProfile([], "2026-12")
    assert.equal(p.length, 31)
    assert.ok(Math.abs(p[0] - 1 / 31) < 1e-9)
    assert.ok(Math.abs(p[30] - 1) < 1e-9)
  })

  it("front-loads when history spends early", () => {
    const gastos: MoneyRow[] = []
    for (const m of [
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]) {
      gastos.push(row(`${m}-01`, 1000))
    }
    const p = paceProfile(gastos, "2026-12")
    assert.ok(p[0] > 0.5, `day1 fraction ${p[0]} should be front-loaded`)
    assert.ok(Math.abs(p[30] - 1) < 1e-6)
  })

  it("paceAtDay scales budget by profile", () => {
    const p = Array.from({ length: 30 }, (_, i) => (i + 1) / 30)
    assert.ok(Math.abs(paceAtDay(3000, p, 14) - 1500) < 1e-6)
  })
})
