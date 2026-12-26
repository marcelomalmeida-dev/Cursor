import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { StayRow } from "../shared/stay.ts"
import {
  costSummary,
  NEXT,
  pickTrip,
  splitTrips,
  tripGaps,
  type TransportRow,
  type Trip,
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
    cover: null,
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
  it("asking for the next trip wins over the page", () => {
    assert.equal(pickTrip(split, "cc", NEXT)?.id, "aa")
    assert.equal(pickTrip({ ...split, upcoming: [] }, "cc", NEXT), null)
  })
  it("a click wins over the page", () => assert.equal(pickTrip(split, "cc", "bb")?.id, "bb"))
  it("falls back when the page is not a trip", () => {
    assert.equal(pickTrip(split, "zz", null)?.id, "aa")
  })
  it("returns null when nothing is upcoming", () => {
    assert.equal(pickTrip(splitTrips([], TODAY), null, null), null)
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

  it("does not count a transport without a date", () => {
    const rows = [transport({ start: null })]
    const gaps = tripGaps({ trip: trip(), stays: [stay()], transports: rows, today: TODAY })
    assert.deepEqual(kinds(gaps), ["transport-out", "transport-back"])
  })
})

describe("costSummary", () => {
  it("sums each type, with what is left to pay where the booking is", () => {
    const sum = costSummary({
      stays: [stay({ price: 300, paid: 100 })],
      transports: [transport({ cost: 90, paid: 90 })],
      places: [
        { cost: 30, category: "Comida" },
        { cost: 12, category: "Mercado" },
        { cost: 18, category: "Atração" },
        { cost: 6, category: null },
        { cost: null, category: "Comida" },
      ],
      people: 3,
    })
    assert.equal(sum.total, 456)
    assert.equal(sum.perPerson, 152)
    assert.deepEqual(sum.groups, [
      { id: "transport", total: 90, left: 0, missing: [] },
      { id: "stay", total: 300, left: 200, missing: [] },
      { id: "food", total: 42, left: 0, missing: [] },
      { id: "other", total: 24, left: 0, missing: [] },
    ])
  })
  it("names the bookings with no price, and takes zero as a price", () => {
    const { groups } = costSummary({
      stays: [stay({ id: "s1", name: "Casa", price: null })],
      transports: [transport({ id: "t1", name: "Voo", cost: null }), transport({ id: "t2", cost: 0 })],
      places: [{ cost: null, category: null }],
      people: 1,
    })
    assert.deepEqual(
      groups.map((group) => group.missing),
      [[{ kind: "transport", id: "t1", name: "Voo" }], [{ kind: "stay", id: "s1", name: "Casa" }], [], []],
    )
  })
  it("has no per person until people is set", () => {
    assert.equal(costSummary({ stays: [], transports: [], places: [], people: 0 }).perPerson, null)
  })
  it("rounds left to cents", () => {
    assert.equal(
      costSummary({ stays: [stay({ price: 0.3, paid: 0.1 })], transports: [], places: [], people: 1 }).groups[1].left,
      0.2,
    )
  })
})

describe("costSummary with expenses", () => {
  const args = {
    stays: [stay({ price: 300, paid: 300 })],
    transports: [transport({ cost: 90, paid: 90 })],
    places: [{ cost: 30, category: "Comida" }, { cost: 50, category: "Atração" }],
    people: 2,
  }
  const spent = (amount: number | null, type: string | null, category: string | null = "Viagens") => ({ amount, type, category })
  const totals = (sum: ReturnType<typeof costSummary>) => sum.groups.map((group) => group.total)

  it("goes by the type of the expense, whatever its category", () => {
    const expenses = [spent(45, "Restauração"), spent(70, "Atividades e outros"), spent(null, "Restauração")]
    assert.deepEqual(totals(costSummary({ ...args, expenses })), [90, 300, 45, 70])
  })
  it("does not count the payment of a booking twice, and adds the tickets bought on the way", () => {
    const expenses = [spent(300, "Estadia"), spent(90, "Transportes"), spent(8.5, "Transportes")]
    assert.deepEqual(totals(costSummary({ ...args, expenses })), [98.5, 300, 30, 50])
  })
  it("keeps the price of a booking whose payment was not linked, also after the trip", () => {
    const sum = costSummary({ ...args, expenses: [spent(8.5, "Transportes")], over: true })
    assert.deepEqual(totals(sum), [90, 300, 30, 50])
  })
  it("reads the category when the type is empty", () => {
    const expenses = [spent(20, null, "Restauração"), spent(25, null, "Mercearia"), spent(12, null, "Outros")]
    const sum = costSummary({ ...args, expenses })
    assert.deepEqual(totals(sum), [90, 300, 45, 50])
    assert.equal(sum.untyped, 0)
  })
  it("says how much has no type instead of guessing, since Viagens can be anything", () => {
    const sum = costSummary({ ...args, expenses: [spent(300, null), spent(12.5, null)] })
    assert.deepEqual(totals(sum), [90, 300, 30, 50])
    assert.equal(sum.untyped, 312.5)
  })
  it("goes by what was spent once the trip is over, where anything was written down", () => {
    const expenses = [spent(12, null, null)]
    assert.deepEqual(totals(costSummary({ ...args, expenses, over: true })), [90, 300, 30, 12])
  })
})
