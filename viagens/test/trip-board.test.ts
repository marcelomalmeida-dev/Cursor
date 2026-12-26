import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { StayRow } from "../shared/stay.ts"
import { nightBars, outsideBoard } from "../shared/tripBoard.ts"

const DAYS = ["2027-05-06", "2027-05-07", "2027-05-08", "2027-05-09"]

function stay(id: string, checkIn: string | null, checkOut: string | null): StayRow {
  return { id, name: id, address: null, checkIn, checkOut, conditions: null, status: null, price: null, paid: null }
}

const bars = (stays: StayRow[], today = "2026-12-25") =>
  nightBars({ days: DAYS, stays, today }).map((bar) => [bar.stay?.id ?? null, bar.first, bar.nights, bar.from, bar.to])

describe("nightBars", () => {
  it("joins the nights of one stay, and the nights that have none", () => {
    assert.deepEqual(bars([stay("a", "2027-05-06T15:00:00", "2027-05-07T11:00:00")]), [
      ["a", 0, 1, "2027-05-06", "2027-05-07"],
      [null, 1, 2, "2027-05-07", "2027-05-09"],
    ])
  })

  it("does not ask for a bed for nights that have gone by", () => {
    assert.deepEqual(bars([], "2027-05-08"), [[null, 2, 1, "2027-05-08", "2027-05-09"]])
  })

  it("has no nights on a one-day trip", () => {
    assert.deepEqual(nightBars({ days: DAYS.slice(0, 1), stays: [], today: "2026-12-25" }), [])
  })

  it("shows a stay that starts before the trip or ends after it only inside the trip", () => {
    assert.deepEqual(bars([stay("a", "2027-05-01", "2027-05-20")]), [["a", 0, 3, "2027-05-06", "2027-05-09"]])
  })
})

describe("outsideBoard", () => {
  it("finds the bookings the board has no room for", () => {
    const stays = [stay("a", "2027-05-06", "2027-05-09"), stay("same nights", "2027-05-06", "2027-05-07"), stay("no date", null, null)]
    const ride = (id: string, start: string | null, end: string | null = null) => ({ id, name: id, kind: null, start, end, cost: null, paid: null })
    const transports = [ride("out", "2027-05-06T07:30:00"), ride("later", "2027-06-01"), ride("lands", "2027-05-05", "2027-05-06"), ride("undated", null)]
    const left = outsideBoard({ days: DAYS, stays, transports, today: "2026-12-25" })
    assert.deepEqual(left.stays.map((row) => row.id), ["same nights", "no date"])
    assert.deepEqual(left.transports.map((row) => row.id), ["later", "undated"])
  })
})
