import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  autoBudget,
  avgUnbudgetedMonthly,
  priorClosedMonths,
  resolveMonthBudget,
} from "../blocks/finance-analytics/src/budgetSplit.ts"
import type { MoneyRow } from "../blocks/finance-analytics/src/types.ts"

function row(date: string, label: string, valor: number): MoneyRow {
  return { id: `${date}-${label}`, date, label, valor }
}

describe("priorClosedMonths", () => {
  it("lists 6 months before the key", () => {
    assert.deepEqual(priorClosedMonths("2026-12", 6), [
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ])
  })
})

describe("autoBudget", () => {
  const goals = new Map<string, number | null>([
    ["casa", 500],
    ["lazer", null],
  ])

  it("sums goals + avg unbudgeted over months with moves", () => {
    const gastos = [
      row("2026-10-05", "Extra", 100),
      row("2026-11-05", "Extra", 200),
      row("2026-11-06", "Casa", 50),
    ]
    assert.equal(avgUnbudgetedMonthly("2026-12", goals, gastos), 150)
    assert.equal(autoBudget("2026-12", goals, gastos), 650)
  })

  it("returns goals only when no history", () => {
    assert.equal(autoBudget("2026-12", goals, []), 500)
  })

  it("prefers manual orçamento", () => {
    const r = resolveMonthBudget("2026-12", goals, [], 900)
    assert.equal(r.mode, "manual")
    assert.equal(r.budget, 900)
    assert.equal(r.auto, 500)
  })
})
