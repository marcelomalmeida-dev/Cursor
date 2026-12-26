import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { formatDayPt } from "../shared/dates.ts"
import {
  bucketPlaces,
  movePlaceDate,
  UNSCHEDULED,
  type PlaceCard,
} from "../shared/itinerary.ts"
import { resetLastGood, settle } from "../shared/signal.ts"

const places: PlaceCard[] = [
  {
    id: "1",
    name: "Cité du Vin",
    dateStart: "2027-04-22T10:00:00",
    dateEnd: null,
    status: "Confirmado",
    visited: false,
    cost: 18,
    category: "Atração",
    transport: "A Pé",
    areaIds: [],
  },
  {
    id: "2",
    name: "Igueldo",
    dateStart: null,
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: 12,
    category: "Natureza",
    transport: "Autocarro",
    areaIds: [],
  },
  {
    id: "3",
    name: "Fora",
    dateStart: "2027-04-20",
    dateEnd: null,
    status: "Ideia",
    visited: true,
    cost: null,
    category: "Comida",
    transport: "Carro",
    areaIds: [],
  },
]

describe("bucketPlaces", () => {
  it("makes one column per inclusive trip day plus Por agendar", () => {
    const buckets = bucketPlaces(places, "2027-04-21", "2027-04-23")
    assert.deepEqual(
      buckets.map((bucket) => bucket.key),
      ["2027-04-21", "2027-04-22", "2027-04-23", UNSCHEDULED],
    )
    assert.equal(buckets[1]?.places[0]?.id, "1")
    assert.deepEqual(
      buckets[3]?.places.map((place) => place.id),
      ["2", "3"],
    )
  })

  it("puts every place in Por agendar when the trip has no dates", () => {
    const buckets = bucketPlaces(places, null, null)
    assert.equal(buckets.length, 1)
    assert.equal(buckets[0]?.key, UNSCHEDULED)
    assert.equal(buckets[0]?.places.length, 3)
  })
})

describe("formatDayPt", () => {
  it("formats a weekday in pt-PT", () => {
    assert.equal(formatDayPt("2027-04-22"), "Qui, 22 abr")
  })
})

describe("movePlaceDate", () => {
  it("keeps the time when moving onto another day", () => {
    assert.deepEqual(movePlaceDate("2027-04-22T10:00:00", "2027-04-22T13:00:00", "2027-04-25"), {
      start: "2027-04-25T10:00:00",
      end: "2027-04-25T13:00:00",
    })
  })

  it("writes a date-only value when the place had no time", () => {
    assert.deepEqual(movePlaceDate("2027-04-22", null, "2027-04-25"), {
      start: "2027-04-25",
      end: null,
    })
  })

  it("clears Data for Por agendar", () => {
    assert.equal(movePlaceDate("2027-04-22T10:00:00", null, null), null)
  })
})

describe("no-signal", () => {
  it("treats an errored empty snapshot as no-signal, not zero rows", () => {
    resetLastGood()
    const first = settle("locais", [], false, false, true)
    assert.equal(first.status, "no-signal")
    assert.equal(first.rows.length, 0)
  })

  it("keeps the last good rows when a refresh fails empty", () => {
    resetLastGood()
    settle("locais", [{ id: "1" }], false, false, false)
    const failed = settle("locais", [], false, false, true)
    assert.equal(failed.status, "no-signal")
    assert.equal(failed.rows.length, 1)
  })

  it("treats a successful empty list as ready", () => {
    resetLastGood()
    const empty = settle("lucerna", [], false, false, false)
    assert.equal(empty.status, "ready")
    assert.equal(empty.rows.length, 0)
  })
})
