import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  ledFor,
  NEAR_RATIO,
  statusLabel,
} from "../blocks/finance-analytics/src/goalBar.ts"

describe("ledFor", () => {
  it("marks over when spent exceeds goal", () => {
    assert.equal(ledFor(1.01, true), "over")
  })
  it(`marks mid at ≥ ${NEAR_RATIO}`, () => {
    assert.equal(ledFor(NEAR_RATIO, true), "mid")
    assert.equal(ledFor(0.84, true), "off")
  })
  it("returns none without a goal", () => {
    assert.equal(ledFor(0.5, false), "none")
  })
})

describe("statusLabel", () => {
  it("formats Passou with excess percent", () => {
    const s = statusLabel(1180, 1000)
    assert.equal(s.text, "Passou · +18%")
    assert.equal(s.tone, "bad")
    assert.equal(s.led, "over")
  })
  it("formats Perto with percent of goal", () => {
    const s = statusLabel(920, 1000)
    assert.equal(s.text, "Perto · 92%")
    assert.equal(s.tone, "near")
  })
  it("formats Dentro under the near threshold", () => {
    const s = statusLabel(640, 1000)
    assert.equal(s.text, "Dentro · 64%")
    assert.equal(s.tone, "data")
  })
  it("formats Sem objetivo", () => {
    const s = statusLabel(100, null)
    assert.equal(s.text, "Sem objetivo")
    assert.equal(s.tone, "muted")
    assert.equal(s.led, "none")
  })
})
