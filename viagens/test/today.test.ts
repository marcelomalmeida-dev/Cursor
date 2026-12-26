import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { PlaceCard } from "../shared/itinerary.ts"
import type { TransportRow } from "../shared/nextTrip.ts"
import type { StayRow } from "../shared/stay.ts"
import { dayPlans } from "../shared/dayPlan.ts"
import { dayAgenda, nearbyFood, onTheRoad, openingDay } from "../shared/today.ts"

type Place = PlaceCard & { lat: number | null; lon: number | null }

function place(id: string, dateStart: string | null, more: Partial<Place> = {}): Place {
  return {
    id, name: id, dateStart, dateEnd: null, status: "Ideia", visited: false, cost: null,
    category: "Atração", transport: null, areaIds: [], lat: null, lon: null, ...more,
  }
}
const stay = (id: string, checkIn: string, checkOut: string): StayRow => ({
  id, name: id, address: "Rua de exemplo, 1", checkIn, checkOut, conditions: null, status: null, price: null, paid: null,
})
const flight: TransportRow = {
  id: "voo", name: "Voo", kind: "Voos", start: "2027-05-06T07:30:00", end: "2027-05-08T18:10:00", cost: null, paid: null,
}
const trip = {
  id: "t", title: "Exemplo", start: "2027-05-06", end: "2027-05-08", people: 2, lat: null, lon: null, cover: null,
}
const places = [
  place("ponte", "2027-05-06T15:00:00"),
  place("museu", "2027-05-07T10:00:00"),
  place("jardim", "2027-05-07"),
  place("jantar", "2027-05-07T20:00:00"),
  place("praça", "2027-05-08T09:00:00"),
]
const all = { trip, places, stays: [stay("casa", "2027-05-06", "2027-05-08")], transports: [flight] }
const agenda = (now: string, day = now.slice(0, 10), more: Partial<typeof all> = {}) => {
  const plan = dayPlans({ ...all, ...more }).days.find((entry) => entry.day === day)
  return plan ? dayAgenda(plan, now).map(({ item, state }) => `${item.kind === "place" ? item.id : item.kind} ${state}`) : null
}

describe("onTheRoad", () => {
  it("goes from the day before to the last day", () => {
    const days = ["2027-05-04", "2027-05-05", "2027-05-08", "2027-05-09"]
    assert.deepEqual(days.map((day) => onTheRoad(trip, day)), [false, true, true, false])
    assert.equal(onTheRoad({ ...trip, start: null, end: null }, "2027-05-07"), false)
  })
})

describe("openingDay", () => {
  const days = ["2027-05-06", "2027-05-07", "2027-05-08"]
  it("is today during the trip, and its first day before", () => {
    assert.equal(openingDay(days, "2027-05-07"), "2027-05-07")
    assert.equal(openingDay(days, "2026-12-26"), "2027-05-06")
    assert.equal(openingDay([], "2026-12-26"), null)
  })
})

describe("dayAgenda", () => {
  it("has the whole day in order, what has no time last", () => {
    assert.deepEqual(agenda("2027-05-07T08:00"), ["museu next", "jantar later", "jardim later"])
  })
  it("keeps what is over, and says what comes next", () => {
    assert.deepEqual(agenda("2027-05-07T10:59"), ["museu next", "jantar later", "jardim later"])
    assert.deepEqual(agenda("2027-05-07T11:00"), ["museu over", "jantar next", "jardim later"])
    assert.deepEqual(agenda("2027-05-07T21:30"), ["museu over", "jantar over", "jardim later"])
  })
  it("counts something with an end as on until then", () => {
    const long = places.map((entry) => (entry.id === "museu" ? { ...entry, dateEnd: "2027-05-07T13:00:00" } : entry))
    assert.deepEqual(agenda("2027-05-07T12:30", undefined, { places: long })?.[0], "museu next")
  })
  it("skips what was seen", () => {
    const seen = places.map((entry) => (entry.id === "museu" ? { ...entry, visited: true } : entry))
    assert.deepEqual(agenda("2027-05-07T08:00", undefined, { places: seen }), ["museu over", "jantar next", "jardim later"])
  })
  it("has the bookings of the day too, even without a time", () => {
    assert.deepEqual(agenda("2027-05-01T08:00", "2027-05-06"), ["transport later", "ponte later", "check-in later"])
  })
  it("is all over on a day that passed", () => {
    assert.deepEqual(agenda("2027-05-08T08:00", "2027-05-07"), ["museu over", "jantar over", "jardim over"])
  })
})

describe("nearbyFood", () => {
  const near = { lat: 44.84, lon: -0.57 }
  const food = (id: string, lat: number, more: Partial<Place> = {}) =>
    place(id, null, { category: "Comida", lat, lon: -0.57, ...more })
  const today = [place("museu", "2027-05-07T10:00:00", near)]
  it("gives the three closest places to eat with no date", () => {
    const options = [food("d", 44.856), food("b", 44.846), food("a", 44.841), food("c", 44.85)]
    assert.deepEqual(nearbyFood([...today, ...options], today).map((entry) => entry.id), ["a", "b", "c"])
  })
  it("leaves out the far, the dated, the visited and the rest", () => {
    const options = [
      food("longe", 44.9),
      food("marcado", 44.841, { dateStart: "2027-05-08" }),
      food("visto", 44.841, { visited: true }),
      place("parque", null, near),
    ]
    assert.deepEqual(nearbyFood([...today, ...options], today), [])
  })
  it("says nothing when the day has no spot on the map", () => {
    assert.deepEqual(nearbyFood([food("a", 44.841)], [place("museu", "2027-05-07")]), [])
  })
})
