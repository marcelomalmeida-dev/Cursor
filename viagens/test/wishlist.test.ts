import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Trip, Wish } from "../shared/nextTrip.ts"
import { wishBoard } from "../shared/wishlist.ts"

const TODAY = "2026-12-25"

function trip(over: Partial<Trip> = {}): Trip {
  return { id: "t1", title: "Oslo", start: null, end: null, people: null, lat: null, lon: null, cover: null, ...over }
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
    people: null,
    board: null,
    notes: null,
    tripIds: [],
    cover: null,
    ...over,
  }
}

const board = (undated: Trip[], wishes: Wish[], planned: Trip[] = []) => wishBoard({ undated, wishes, planned, today: TODAY })

describe("wishBoard", () => {
  it("puts dated options first, then the rest by name", () => {
    const { open } = board(
      [trip()],
      [
        wish({ id: "w1", name: "Zagreb" }),
        wish({ id: "w2", name: "Lyon", start: "2027-09-01", end: "2027-09-04" }),
        wish({ id: "w3", name: "Bruges", start: "2027-05-01", end: "2027-05-04" }),
      ],
    )
    assert.deepEqual(open.map((row) => row.name), ["Bruges", "Lyon", "Oslo", "Zagreb"])
  })

  it("keeps two options for the same place apart, both tied to the undated trip", () => {
    const { open } = board(
      [trip({ title: "Nápoles" })],
      [
        wish({ id: "a", name: "Napoles", start: "2027-05-06", end: "2027-05-13" }),
        wish({ id: "b", name: "Nápoles", start: "2027-10-01", end: "2027-10-04" }),
      ],
    )
    assert.deepEqual(open.map((row) => [row.wishId, row.tripId]), [["a", "t1"], ["b", "t1"]])
  })

  it("compares by person and night only when it has what it needs", () => {
    const full = { start: "2027-05-01", end: "2027-05-05", flights: 200, stay: 400, people: 2 }
    const { open } = board([], [wish(full), wish({ ...full, id: "w2", name: "Quito", people: null }), wish({ ...full, id: "w3", name: "Roma", stay: null })])
    assert.deepEqual(open.map((row) => row.perPersonNight), [75, null, null])
    assert.deepEqual(open.map((row) => row.total), [600, 600, null])
    assert.equal(open[0]?.nights, 4)
  })

  it("separates planned and discarded ones", () => {
    const planned = trip({ id: "p", title: "Lisboa", start: "2027-04-01", end: "2027-04-03" })
    const result = board(
      [],
      [wish({ id: "a", tripIds: ["p"], status: "Reservado" }), wish({ id: "b", status: "Descartado" }), wish({ id: "c" })],
      [planned],
    )
    assert.deepEqual(result.open.map((row) => row.wishId), ["c"])
    assert.deepEqual(result.planned.map((row) => [row.option.wishId, row.trip.id]), [["a", "p"]])
    assert.deepEqual(result.discarded.map((row) => row.wishId), ["b"])
  })

  it("does not hide an undated trip behind a discarded option", () => {
    const { open } = board([trip({ title: "Porto" })], [wish({ status: "Descartado" })])
    assert.deepEqual(open.map((row) => row.tripId), ["t1"])
  })

  it("flags dates that have gone by, and leaves them for last", () => {
    const { open } = board([], [wish({ start: "2026-05-01", end: "2026-05-04" }), wish({ id: "w2", name: "Z", start: "2027-05-01" })])
    assert.deepEqual(open.map((row) => row.expired), [false, true])
  })

  it("borrows the photo and the spot of the trip it belongs to", () => {
    const oslo = trip({ cover: "https://a.example/oslo.jpg", lat: 59.9, lon: 10.7 })
    const { open } = board([oslo], [wish({ id: "a", name: "Oslo", cover: "https://a.example/own.jpg" }), wish({ id: "b" })])
    assert.deepEqual(open.map((row) => [row.name, row.covers, row.spot]), [
      ["Oslo", ["https://a.example/own.jpg", "https://a.example/oslo.jpg"], { lat: 59.9, lon: 10.7 }],
      ["Porto", [], null],
    ])
    const planned = trip({ id: "p", start: "2027-04-01", cover: "https://a.example/p.jpg" })
    assert.deepEqual(board([], [wish({ tripIds: ["p"] })], [planned]).planned[0]?.option.covers, ["https://a.example/p.jpg"])
  })
})
