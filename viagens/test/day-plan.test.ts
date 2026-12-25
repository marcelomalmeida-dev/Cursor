import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { dayPlans } from "../shared/dayPlan.ts"
import type { PlaceCard } from "../shared/itinerary.ts"
import type { TransportRow, Trip } from "../shared/nextTrip.ts"
import type { StayRow } from "../shared/stay.ts"

const trip: Trip = {
  id: "a1",
  title: "Lisboa",
  start: "2027-02-14",
  end: "2027-02-16",
  people: 2,
  lat: null,
  lon: null,
}

function place(id: string, dateStart: string | null, over: Partial<PlaceCard> = {}): PlaceCard {
  return {
    id,
    name: id,
    dateStart,
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: null,
    category: null,
    transport: null,
    areaIds: [],
    ...over,
  }
}

const hotel: StayRow = {
  id: "hotel",
  name: "Hotel",
  address: null,
  checkIn: "2027-02-14T15:00:00",
  checkOut: "2027-02-16T11:00:00",
  conditions: null,
  status: null,
  price: null,
  paid: null,
}

const flight: TransportRow = {
  id: "flight",
  name: "Voo",
  kind: "Voos",
  start: "2027-02-14T07:30:00.000+00:00",
  end: null,
  cost: null,
  paid: null,
}

function plan(places: PlaceCard[], stays: StayRow[] = [], transports: TransportRow[] = []) {
  return dayPlans({ trip, places, stays, transports })
}

describe("dayPlans", () => {
  it("makes one entry per day of the trip", () => {
    assert.deepEqual(plan([]).days.map((day) => day.day), ["2027-02-14", "2027-02-15", "2027-02-16"])
  })

  it("orders by time across flights, check-in and places, then untimed confirmed", () => {
    const { days } = plan(
      [
        place("jantar", "2027-02-14T20:00:00"),
        place("museu", "2027-02-14", { status: "Confirmado" }),
        place("almoço", "2027-02-14T13:00:00"),
      ],
      [hotel],
      [flight],
    )
    assert.deepEqual(days[0]?.items.map((item) => item.id), ["flight", "almoço", "hotel", "jantar", "museu"])
    assert.deepEqual(days[0]?.items.map((item) => item.time), ["07:30", "13:00", "15:00", "20:00", null])
  })

  it("puts a flight without a time before untimed places", () => {
    const { days } = plan(
      [place("a", "2027-02-14", { status: "Confirmado" })],
      [],
      [{ ...flight, start: "2027-02-14" }],
    )
    assert.deepEqual(days[0]?.items.map((item) => item.id), ["flight", "a"])
  })

  it("folds untimed ideas, but not visited ones", () => {
    const { days } = plan([place("ideia", "2027-02-15"), place("visto", "2027-02-15", { visited: true })])
    assert.deepEqual(days[1]?.ideas.map((row) => row.id), ["ideia"])
    assert.deepEqual(days[1]?.items.map((item) => item.id), ["visto"])
  })

  it("shows a return ticket on both days", () => {
    const { days } = plan([], [], [{ ...flight, end: "2027-02-16T18:10:00" }])
    assert.deepEqual(days.map((day) => day.items.map((item) => item.time)), [["07:30"], [], ["18:10"]])
    assert.deepEqual(
      days.flatMap((day) => day.items.map((item) => item.kind === "transport" && item.leg)),
      ["out", "back"],
    )
  })

  it("calls an overnight outbound landing an arrival, not a return", () => {
    const { days } = plan([], [], [{ ...flight, start: "2027-02-13T23:00:00", end: "2027-02-14T06:00:00" }])
    const item = days[0]?.items[0]
    assert.equal(item?.kind === "transport" && item.leg, "arrival")
  })

  it("shows a same-day arrival once", () => {
    const { days } = plan([], [], [{ ...flight, end: "2027-02-14T09:00:00" }])
    assert.equal(days[0]?.items.length, 1)
  })

  it("keeps places without a day, or outside the trip, reachable", () => {
    const { loose } = plan([place("sem", null), place("fora", "2027-03-01")])
    assert.deepEqual(loose.map((row) => row.id), ["sem", "fora"])
  })

  it("says where each night is slept, and the last day has none", () => {
    const { days } = plan([], [hotel])
    assert.deepEqual(days.map((day) => day.night?.id ?? null), ["hotel", "hotel", null])
    assert.deepEqual(days[2]?.items.map((item) => item.kind), ["check-out"])
  })
})
