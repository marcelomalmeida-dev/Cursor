import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { StayRow } from "../shared/stay.ts"
import {
  costSummary,
  ideaList,
  leadOf,
  pickTrip,
  splitTrips,
  tripGaps,
  undatedTransports,
  type TransportRow,
  type Trip,
  type Wish,
} from "../shared/nextTrip.ts"

const TODAY = "2026-12-25"

function trip(over: Partial<Trip> = {}): Trip {
  return {
    id: "a1",
    title: "Lisboa",
    start: "2027-02-14",
    end: "2027-02-17",
    people: 2,
    lat: null,
    lon: null,
    ...over,
  }
}

function stay(over: Partial<StayRow> = {}): StayRow {
  return {
    id: "s1",
    name: "Hotel",
    address: null,
    checkIn: "2027-02-14",
    checkOut: "2027-02-17",
    conditions: null,
    status: null,
    price: null,
    paid: null,
    ...over,
  }
}

function transport(over: Partial<TransportRow> = {}): TransportRow {
  return {
    id: "t1",
    name: "Voo",
    kind: "Voos",
    start: "2027-02-14T07:30:00.000+00:00",
    end: null,
    cost: null,
    paid: null,
    ...over,
  }
}

function wish(over: Partial<Wish> = {}): Wish {
  return {
    id: "w1",
    name: "Porto",
    status: "Ideia",
    start: null,
    end: null,
    flights: null,
    stay: null,
    tripIds: [],
    ...over,
  }
}

describe("splitTrips", () => {
  it("orders upcoming by date, past from newest, and keeps undated apart", () => {
    const split = splitTrips(
      [
        trip({ id: "later", start: "2027-04-21", end: "2027-04-27" }),
        trip({ id: "next" }),
        trip({ id: "old", start: "2025-05-01", end: "2025-05-03" }),
        trip({ id: "recent", start: "2026-11-10", end: "2026-11-14" }),
        trip({ id: "idea", start: null, end: null }),
      ],
      TODAY,
    )
    assert.deepEqual(split.upcoming.map((row) => row.id), ["next", "later"])
    assert.deepEqual(split.past.map((row) => row.id), ["recent", "old"])
    assert.deepEqual(split.undated.map((row) => row.id), ["idea"])
  })

  it("keeps a trip that ends today in upcoming", () => {
    const split = splitTrips([trip({ start: "2026-12-20", end: TODAY })], TODAY)
    assert.equal(split.upcoming.length, 1)
  })
})

describe("pickTrip", () => {
  const split = splitTrips(
    [trip({ id: "aa" }), trip({ id: "bb", start: "2027-04-21", end: "2027-04-27" }), trip({ id: "cc", start: "2025-01-01", end: null })],
    TODAY,
  )
  it("opens on the next trip", () => assert.equal(pickTrip(split, null, null)?.id, "aa"))
  it("opens on the trip whose page holds the block, even a past one", () => {
    assert.equal(pickTrip(split, "C-C", null)?.id, "cc")
  })
  it("a click wins over the page", () => assert.equal(pickTrip(split, "cc", "bb")?.id, "bb"))
  it("falls back when the page is not a trip", () => {
    assert.equal(pickTrip(split, "zz", null)?.id, "aa")
  })
  it("returns null when nothing is upcoming", () => {
    assert.equal(pickTrip(splitTrips([], TODAY), null, null), null)
  })
})

describe("leadOf", () => {
  it("leads with gaps until 15 days out, days from 14, today during", () => {
    assert.equal(leadOf(trip(), "2027-01-30"), "missing")
    assert.equal(leadOf(trip(), "2027-01-31"), "days")
    assert.equal(leadOf(trip(), "2027-02-14"), "today")
    assert.equal(leadOf(trip(), "2027-02-18"), "done")
  })
})

describe("tripGaps", () => {
  const kinds = (gaps: ReturnType<typeof tripGaps>) => gaps.map((gap) => gap.kind)

  it("lists everything missing on an empty trip", () => {
    const gaps = tripGaps({ trip: trip({ people: null }), stays: [], transports: [], today: TODAY })
    assert.deepEqual(kinds(gaps), ["transport-out", "transport-back", "nights", "people"])
    assert.deepEqual(gaps[2], { kind: "nights", from: "2027-02-14", to: "2027-02-17", nights: 3 })
  })

  it("is empty on a complete trip", () => {
    const gaps = tripGaps({
      trip: trip(),
      stays: [stay({ price: 300, paid: 300 })],
      transports: [transport({ cost: 90, paid: 90 }), transport({ id: "t2", start: "2027-02-17" })],
      today: TODAY,
    })
    assert.deepEqual(gaps, [])
  })

  it("counts one return ticket for both ends", () => {
    const gaps = tripGaps({
      trip: trip(),
      stays: [stay()],
      transports: [transport({ start: "2027-02-14", end: "2027-02-17" })],
      today: TODAY,
    })
    assert.deepEqual(gaps, [])
  })

  it("groups nights without a stay and skips the covered ones", () => {
    const gaps = tripGaps({
      trip: trip({ start: "2027-04-21", end: "2027-04-27" }),
      stays: [stay({ checkIn: "2027-04-22T15:00:00", checkOut: "2027-04-24T11:00:00" })],
      transports: [transport({ start: "2027-04-21", end: "2027-04-27" })],
      today: TODAY,
    })
    assert.deepEqual(gaps, [
      { kind: "nights", from: "2027-04-21", to: "2027-04-22", nights: 1 },
      { kind: "nights", from: "2027-04-24", to: "2027-04-27", nights: 3 },
    ])
  })

  it("asks for one transport on a day trip and no stay", () => {
    const gaps = tripGaps({ trip: trip({ end: null }), stays: [], transports: [], today: TODAY })
    assert.deepEqual(kinds(gaps), ["transport-out"])
  })

  it("does not let an overpaid row hide a debt", () => {
    const gaps = tripGaps({
      trip: trip(),
      stays: [stay({ price: 100, paid: 180 })],
      transports: [transport({ start: "2027-02-14", end: "2027-02-17", cost: 50, paid: 0 })],
      today: TODAY,
    })
    assert.deepEqual(gaps, [{ kind: "pay", amount: 50 }])
  })

  it("during the trip only looks ahead", () => {
    const gaps = tripGaps({ trip: trip(), stays: [], transports: [], today: "2027-02-16" })
    assert.deepEqual(gaps, [
      { kind: "transport-back", day: "2027-02-17" },
      { kind: "nights", from: "2027-02-16", to: "2027-02-17", nights: 1 },
    ])
  })

  it("asks for nothing once the trip is over except debts", () => {
    const gaps = tripGaps({ trip: trip({ people: null }), stays: [stay({ price: 10, paid: null })], transports: [], today: "2027-03-01" })
    assert.deepEqual(gaps, [{ kind: "pay", amount: 10 }])
  })

  it("asks for dates when the trip has none, never says it is complete", () => {
    const gaps = tripGaps({ trip: trip({ start: null, end: null }), stays: [], transports: [], today: TODAY })
    assert.deepEqual(gaps, [{ kind: "dates" }])
  })

  it("does not count a transport without a date, and names it", () => {
    const rows = [transport({ start: null })]
    const gaps = tripGaps({ trip: trip(), stays: [stay()], transports: rows, today: TODAY })
    assert.deepEqual(kinds(gaps), ["transport-out", "transport-back"])
    assert.deepEqual(undatedTransports(rows).map((row) => row.id), ["t1"])
  })
})

describe("costSummary", () => {
  it("gives total, left to pay and per person, with places in the total only", () => {
    const sum = costSummary({
      stays: [stay({ price: 300, paid: 100 })],
      transports: [transport({ cost: 90, paid: 90 })],
      places: [{ cost: 30 }, { cost: null }],
      people: 3,
    })
    assert.deepEqual(sum, {
      total: 420,
      left: 200,
      perPerson: 140,
      parts: { transport: 90, stay: 300, places: 30 },
    })
  })
  it("has no per person until people is set", () => {
    assert.equal(costSummary({ stays: [], transports: [], places: [], people: 0 }).perPerson, null)
  })
  it("rounds left to cents", () => {
    assert.equal(
      costSummary({ stays: [stay({ price: 0.3, paid: 0.1 })], transports: [], places: [], people: 1 }).left,
      0.2,
    )
  })
})

describe("ideaList", () => {
  it("shows a name once, keeping what the wishlist knows", () => {
    const ideas = ideaList(
      [trip({ id: "n", title: "Nápoles", start: null, end: null }), trip({ id: "c", title: "Copenhaga", start: null, end: null })],
      [wish({ id: "w", name: "napoles ", flights: 80, start: "2027-10-01", end: "2027-10-04" })],
      [],
    )
    assert.deepEqual(ideas.map((idea) => idea.name), ["Copenhaga", "Nápoles"])
    assert.equal(ideas[1]?.flights, 80)
    assert.equal(ideas[1]?.start, "2027-10-01")
    assert.equal(ideas[1]?.id, "n")
  })
  it("merges a wish linked to an undated trip whatever its name", () => {
    const ideas = ideaList(
      [trip({ id: "n", title: "Itália", start: null })],
      [wish({ name: "Roma", tripIds: ["n"], flights: 60 })],
      [],
    )
    assert.deepEqual(ideas.map((idea) => [idea.name, idea.flights]), [["Itália", 60]])
  })
  it("drops discarded wishes and those already planned", () => {
    const ideas = ideaList(
      [],
      [wish({ status: "Descartado" }), wish({ id: "w2", name: "Madrid", tripIds: ["a1"] }), wish({ id: "w3", name: "Oslo" })],
      [trip()],
    )
    assert.deepEqual(ideas.map((idea) => idea.name), ["Oslo"])
  })
})
