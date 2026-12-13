import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { priorClosedMonths, unbudgetedCategoryAvgs } from "../blocks/finance-analytics/src/budgetSplit.ts"
import { pickDefaultConta, todayYmd } from "../blocks/finance-analytics/src/expense.ts"
import { formatEuroWhole } from "../blocks/finance-analytics/src/format.ts"
import { monthRangesFor } from "../blocks/finance-analytics/src/period.ts"
import type { MoneyRow } from "../blocks/finance-analytics/src/types.ts"

describe("lookback month ranges", () => {
  it("builds 12 contiguous monthly ranges across a year boundary", () => {
    const ranges = monthRangesFor(priorClosedMonths("2026-12", 12))
    assert.equal(ranges.length, 12)
    assert.equal(ranges[0].start, "2025-12-01")
    assert.equal(ranges[11].endExclusive, "2026-12-01")
    for (let i = 1; i < ranges.length; i++) {
      assert.equal(ranges[i].start, ranges[i - 1].endExclusive)
    }
  })
})

describe("unbudgeted average with more than 999 rows", () => {
  it("uses every row, not the first 999", () => {
    const rows: MoneyRow[] = []
    let id = 0
    for (const key of priorClosedMonths("2026-12", 12)) {
      // 130 rows a month = 1.560 rows; 100 € fixas each month
      for (let i = 0; i < 129; i++) {
        rows.push({ id: String(id++), date: `${key}-10`, valor: 10, label: "Mercearia" })
      }
      rows.push({ id: String(id++), date: `${key}-01`, valor: 100, label: "Despesas fixas" })
    }
    assert.ok(rows.length > 999)
    const goals = new Map<string, number | null>([["mercearia", 500]])
    const avgs = unbudgetedCategoryAvgs("2026-12", goals, rows)
    assert.equal(avgs.length, 1)
    assert.equal(avgs[0].name, "Despesas fixas")
    assert.equal(Math.round(avgs[0].avg), 100)
  })
})

describe("new expense defaults", () => {
  it("defaults the date to today", () => {
    assert.match(todayYmd(), /^\d{4}-\d{2}-\d{2}$/)
    const d = new Date()
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    assert.equal(todayYmd(), local)
  })
  it("prefers the last used account, then the category's usual one", () => {
    const opts = ["BPI", "CGD", "Revolut Conjunta"]
    assert.equal(pickDefaultConta(opts, "CGD", "Revolut Conjunta"), "Revolut Conjunta")
    assert.equal(pickDefaultConta(opts, "CGD", null), "CGD")
    assert.equal(pickDefaultConta(opts, "Etoro", "Ticket"), "BPI")
  })
})

describe("formatEuroWhole", () => {
  it("rounds and groups thousands", () => {
    assert.equal(formatEuroWhole(8400), "8.400 €")
    assert.equal(formatEuroWhole(7535.82), "7.536 €")
    assert.equal(formatEuroWhole(667.5), "668 €")
  })
})
