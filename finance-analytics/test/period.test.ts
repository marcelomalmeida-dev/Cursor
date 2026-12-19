import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  clipRangeToToday,
  horizonAnchor,
  monthChunks,
  resolveRange,
  shouldChunkGastos,
  trailingHorizonRange,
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

describe("trailingHorizonRange", () => {
  it("ends at the anchor month inclusive", () => {
    assert.deepEqual(trailingHorizonRange(2026, 12, 3), {
      start: "2026-10-01",
      endExclusive: "2027-01-01",
    })
  })

  it("covers twelve months", () => {
    assert.deepEqual(trailingHorizonRange(2026, 12, 12), {
      start: "2026-01-01",
      endExclusive: "2027-01-01",
    })
  })
})

describe("horizonAnchor", () => {
  it("uses the month for month mode", () => {
    const period: PeriodState = {
      mode: "month",
      month: 5,
      year: 2026,
      customStart: "2026-05-01",
      customEnd: "2026-05-31",
    }
    assert.deepEqual(horizonAnchor(period), { year: 2026, month: 5 })
  })

  it("uses quarter end month", () => {
    const period: PeriodState = {
      mode: "quarter",
      month: 11,
      year: 2026,
      customStart: "2026-11-01",
      customEnd: "2026-11-30",
    }
    assert.deepEqual(horizonAnchor(period), { year: 2026, month: 12 })
  })
})

describe("clipRangeToToday", () => {
  it("cuts the current month at tomorrow", () => {
    const now = new Date(2026, 11, 12) // Dec 12 2026 local
    assert.deepEqual(
      clipRangeToToday(
        { start: "2026-12-01", endExclusive: "2027-01-01" },
        now,
      ),
      { start: "2026-12-01", endExclusive: "2026-12-13" },
    )
  })

  it("leaves a past month alone", () => {
    const now = new Date(2026, 11, 12)
    assert.deepEqual(
      clipRangeToToday(
        { start: "2026-11-01", endExclusive: "2026-12-01" },
        now,
      ),
      { start: "2026-11-01", endExclusive: "2026-12-01" },
    )
  })
})
