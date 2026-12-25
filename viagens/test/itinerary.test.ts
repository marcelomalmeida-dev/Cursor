import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { formatDayPt } from "../shared/dates.ts"
import {
  bucketPlaces,
  filterPlaces,
  movePlaceDate,
  UNSCHEDULED,
  type PlaceCard,
} from "../shared/itinerary.ts"
import {
  applyOptimistic,
  isNoSignal,
  rollbackOptimistic,
} from "../shared/optimistic.ts"
import { resetLastGood, settle } from "../shared/signal.ts"
import { placeCounts } from "../shared/places.ts"

const places: PlaceCard[] = [
  {
    id: "1",
    name: "Guggenheim",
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

describe("filters and counts", () => {
  it("filters confirmed and unvisited places", () => {
    assert.deepEqual(
      filterPlaces(places, "confirmados").map((place) => place.id),
      ["1"],
    )
    assert.deepEqual(
      filterPlaces(places, "por-visitar").map((place) => place.id),
      ["1", "2"],
    )
  })

  it("counts confirmed, planned and visited", () => {
    const counts = placeCounts(places)
    assert.equal(counts.confirmed, 1)
    assert.equal(counts.planned, 3)
    assert.equal(counts.visited, 1)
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

describe("optimistic updates", () => {
  it("applies a local patch and rolls back to the previous row", () => {
    const moved = applyOptimistic(places, "2", { dateStart: "2027-04-23", dateEnd: null })
    assert.equal(moved.find((place) => place.id === "2")?.dateStart, "2027-04-23")
    const rolled = rollbackOptimistic(moved, places[1]!)
    assert.equal(rolled.find((place) => place.id === "2")?.dateStart, null)
  })
})

describe("no-signal", () => {
  it("treats an errored empty snapshot as no-signal, not zero rows", () => {
    resetLastGood()
    const first = settle("locais", [], false, false, true)
    assert.equal(first.status, "no-signal")
    assert.equal(first.rows.length, 0)
    assert.equal(isNoSignal("error", 0, true), true)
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
    const empty = settle("basileia", [], false, false, false)
    assert.equal(empty.status, "ready")
    assert.equal(empty.rows.length, 0)
  })
})
