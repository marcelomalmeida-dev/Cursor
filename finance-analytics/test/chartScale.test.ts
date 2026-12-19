import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  areaAbove,
  formatAxisCompact,
  niceScale,
  roundedTopBar,
} from "../blocks/finance-analytics/src/chartScale.ts"

describe("niceScale", () => {
  it("ends just above the max with round steps", () => {
    assert.deepEqual(niceScale(0, 6800).ticks, [0, 2000, 4000, 6000, 8000])
  })
  it("starts below zero for negative values", () => {
    const s = niceScale(-500, 3200)
    assert.equal(s.min, -1000)
    assert.equal(s.ticks[0], -1000)
    assert.ok(s.max >= 3200)
  })
  it("does not overshoot like the old ticks (7.300 → 8.000, not 15.000)", () => {
    assert.equal(niceScale(0, 7300).max, 8000)
  })
  it("handles all-zero data", () => {
    const s = niceScale(0, 0)
    assert.ok(s.max > 0)
    assert.ok(s.ticks.length >= 2)
  })
})

describe("formatAxisCompact", () => {
  it("abbreviates in pt-PT", () => {
    assert.equal(formatAxisCompact(0), "0")
    assert.equal(formatAxisCompact(500), "500")
    assert.equal(formatAxisCompact(2000), "2 mil")
    assert.equal(formatAxisCompact(2500), "2,5 mil")
    assert.equal(formatAxisCompact(-1000), "−1 mil")
  })
})

describe("roundedTopBar", () => {
  it("returns empty for zero height", () => {
    assert.equal(roundedTopBar(0, 0, 10, 0), "")
  })
})

describe("areaAbove", () => {
  const id = (v: number) => v
  it("is empty when a never exceeds b", () => {
    assert.equal(areaAbove([0, 1, 2], [0, 1, 2], [1, 2, 3], id), "")
  })
  it("interpolates the crossing point", () => {
    // a crosses b at x = 0.5
    const d = areaAbove([0, 1], [0, 2], [1, 1], id)
    assert.match(d, /^M0\.5 1\.0/)
  })
})
