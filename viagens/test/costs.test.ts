import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { tripCosts } from "../shared/costs.ts"
import { formatEuro } from "../shared/money.ts"

describe("tripCosts", () => {
  it("sums raw stay, transport and place numbers", () => {
    const costs = tripCosts({
      stays: [
        { amount: 486, paid: 150 },
        { amount: 612.4, paid: 0 },
      ],
      transports: [
        { amount: 214.8, paid: 214.8 },
        { amount: 198.5, paid: 0 },
      ],
      places: [{ cost: 18 }, { cost: null }, { cost: 45 }],
      people: 3,
      days: 7,
    })
    assert.equal(costs.total, 486 + 612.4 + 214.8 + 198.5 + 18 + 45)
    assert.equal(costs.paid, 150 + 214.8)
    assert.equal(costs.remaining, costs.total - costs.paid)
    assert.equal(costs.perPerson, costs.total / 3)
    assert.equal(costs.perDay, costs.total / 7)
  })

  it("treats empty place cost as 0 and empty paid as 0", () => {
    const costs = tripCosts({
      stays: [{ amount: 100, paid: null }],
      transports: [{ amount: null, paid: null }],
      places: [{ cost: null }],
      people: 2,
      days: 4,
    })
    assert.equal(costs.total, 100)
    assert.equal(costs.paid, 0)
    assert.equal(costs.remaining, 100)
  })

  it("shows signed remaining when overpaid", () => {
    const costs = tripCosts({
      stays: [{ amount: 80, paid: 100 }],
      transports: [],
      places: [],
      people: 2,
      days: 2,
    })
    assert.equal(costs.remaining, -20)
  })

  it("returns null per person and per day when people or dates are missing", () => {
    const costs = tripCosts({
      stays: [{ amount: 50, paid: 10 }],
      transports: [],
      places: [],
      people: 0,
      days: null,
    })
    assert.equal(costs.perPerson, null)
    assert.equal(costs.perDay, null)
  })
})

describe("formatEuro", () => {
  it("formats pt-PT currency", () => {
    assert.equal(formatEuro(1234.5), "1.234,50 €")
    assert.equal(formatEuro(-20), "−20,00 €")
  })
})
