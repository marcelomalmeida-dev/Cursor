import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  monthChunks,
  resolveRange,
  shouldChunkGastos,
} from "../blocks/finance-analytics/src/period.ts"
import type { PeriodState } from "../blocks/finance-analytics/src/types.ts"

describe("resolveRange", () => {
  it("resolves a calendar month", () => {
    const period: PeriodState = {
      mode: "month",
      month: 12,
      year: 2026,
      customStart: "2026-12-01",
      customEnd: "2026-12-31",
    }
    assert.deepEqual(resolveRange(period), {
      start: "2026-12-01",
      endExclusive: "2027-01-01",
    })
  })

  it("resolves a quarter from an anchor month", () => {
    const period: PeriodState = {
      mode: "quarter",
      month: 11,
      year: 2026,
      customStart: "2026-11-01",
      customEnd: "2026-11-30",
    }
    assert.deepEqual(resolveRange(period), {
      start: "2026-10-01",
      endExclusive: "2027-01-01",
    })
  })
})

describe("monthChunks", () => {
  it("splits a year into 12 months", () => {
    const chunks = monthChunks({
      start: "2026-01-01",
      endExclusive: "2027-01-01",
    })
    assert.equal(chunks.length, 12)
    assert.equal(chunks[0].start, "2026-01-01")
    assert.equal(chunks[11].endExclusive, "2027-01-01")
  })
})

describe("shouldChunkGastos", () => {
  it("chunks year mode", () => {
    assert.equal(
      shouldChunkGastos("year", {
        start: "2026-01-01",
        endExclusive: "2027-01-01",
      }),
      true,
    )
  })

  it("does not chunk a single month", () => {
    assert.equal(
      shouldChunkGastos("month", {
        start: "2026-12-01",
        endExclusive: "2027-01-01",
      }),
      false,
    )
  })
})
