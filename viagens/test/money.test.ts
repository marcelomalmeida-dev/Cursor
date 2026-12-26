import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { formatEuro } from "../shared/money.ts"

describe("formatEuro", () => {
  it("formats pt-PT currency", () => {
    assert.equal(formatEuro(1234.5), "1.234,50 €")
    assert.equal(formatEuro(-20), "−20,00 €")
  })
})
