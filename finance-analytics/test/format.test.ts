import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { parseEuroInput } from "../blocks/finance-analytics/src/format.ts"

describe("parseEuroInput", () => {
  it("parses pt-PT thousands and decimal", () => {
    assert.equal(parseEuroInput("1.250,50"), 1250.5)
  })
  it("parses comma decimal", () => {
    assert.equal(parseEuroInput("250,00"), 250)
  })
  it("parses plain number", () => {
    assert.equal(parseEuroInput("1250.5"), 1250.5)
  })
  it("returns null for empty", () => {
    assert.equal(parseEuroInput("  "), null)
  })
})
