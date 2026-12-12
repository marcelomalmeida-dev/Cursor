import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  autoBudget,
  avgUnbudgetedMonthly,
  priorClosedMonths,
  resolveMonthBudget,
  unbudgetedCategoryAvgs,
} from "../blocks/finance-analytics/src/budgetSplit.ts"
import type { MoneyRow } from "../blocks/finance-analytics/src/types.ts"

function row(date: string, label: string, valor: number): MoneyRow {
  return { id: `${date}-${label}`, date, label, valor }
}

describe("priorClosedMonths", () => {
  it("lists 12 months before the key by default", () => {
    assert.equal(priorClosedMonths("2026-12").length, 12)
    assert.equal(priorClosedMonths("2026-12")[0], "2025-12")
    assert.equal(priorClosedMonths("2026-12")[11], "2026-11")
  })
})

describe("autoBudget", () => {
  const goals = new Map<string, number | null>([
    ["casa", 500],
    ["lazer", null],
  ])

  it("dilutes an annual spike across months with moves", () => {
    const months = priorClosedMonths("2026-12", 12)
    const gastos: MoneyRow[] = []
    for (let i = 0; i < 11; i++) {
      gastos.push(row(`${months[i]}-05`, "Extra", 100))
    }
    gastos.push(row(`${months[11]}-05`, "Extra", 4000))
    // 5100 / 12 = 425
    assert.ok(
      Math.abs(avgUnbudgetedMonthly("2026-12", goals, gastos) - 425) < 0.01,
    )
    assert.equal(autoBudget("2026-12", goals, gastos), 925)
  })

  it("returns goals only when no history", () => {
    assert.equal(autoBudget("2026-12", goals, []), 500)
  })

  it("lists per-category averages", () => {
    const months = priorClosedMonths("2026-12", 12)
    const gastos = months.map((k) => row(`${k}-01`, "Despesas fixas", 100))
    const cats = unbudgetedCategoryAvgs("2026-12", goals, gastos)
    assert.equal(cats.length, 1)
    assert.equal(cats[0].name, "Despesas fixas")
    assert.equal(cats[0].avg, 100)
  })

  it("prefers manual orçamento", () => {
    const r = resolveMonthBudget("2026-12", goals, [], 900)
    assert.equal(r.mode, "manual")
    assert.equal(r.budget, 900)
    assert.equal(r.auto, 500)
  })
})
