import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  splitByGoal,
  sumValor,
} from "../blocks/finance-analytics/src/budgetSplit.ts"
import type { MoneyRow } from "../blocks/finance-analytics/src/types.ts"

function row(label: string, valor: number): MoneyRow {
  return { id: label, date: "2026-12-01", valor, label }
}

describe("splitByGoal", () => {
  it("splits budgeted vs unbudgeted by lowercase category name", () => {
    const goals = new Map<string, number | null>([
      ["casa", 500],
      ["lazer", null],
    ])
    const gastos = [
      row("Casa", 100),
      row("Lazer", 40),
      row("Extra", 25),
    ]
    const { budgeted, unbudgeted } = splitByGoal(gastos, goals)
    assert.deepEqual(
      budgeted.map((r) => r.label),
      ["Casa"],
    )
    assert.deepEqual(
      unbudgeted.map((r) => r.label).sort(),
      ["Extra", "Lazer"],
    )
    assert.equal(sumValor(budgeted), 100)
    assert.equal(sumValor(unbudgeted), 65)
  })

  it("treats zero goals as unbudgeted", () => {
    const goals = new Map<string, number | null>([["casa", 0]])
    const { budgeted, unbudgeted } = splitByGoal([row("Casa", 10)], goals)
    assert.equal(budgeted.length, 0)
    assert.equal(unbudgeted.length, 1)
  })
})
