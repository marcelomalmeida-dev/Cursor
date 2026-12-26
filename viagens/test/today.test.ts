import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { PlaceCard } from "../shared/itinerary.ts"
import type { TransportRow } from "../shared/nextTrip.ts"
import type { StayRow } from "../shared/stay.ts"
import { nearbyFood, todayPlan } from "../shared/today.ts"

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
const at = (now: string) => todayPlan({ ...all, now })
const ids = (plan: ReturnType<typeof at>) => plan && [plan.day, plan.next?.id, plan.rest.map((item) => item.id)]

describe("todayPlan", () => {
  it("is closed until the day before, and after the trip", () => {
    assert.equal(at("2027-05-04T23:00"), null)
    assert.equal(at("2027-05-09T08:00"), null)
    assert.equal(todayPlan({ ...all, trip: { ...trip, start: null, end: null }, now: "2027-05-07T08:00" }), null)
  })
  it("opens the day before on the first departure", () => {
    const plan = at("2027-05-05T09:00")
    assert.deepEqual(ids(plan), ["2027-05-06", "voo", ["ponte"]])
    assert.equal(plan?.bed?.id, "casa")
  })
  it("shows what is next, then the rest of the day", () => {
    assert.deepEqual(ids(at("2027-05-07T08:00")), ["2027-05-07", "museu", ["jantar", "jardim"]])
  })
  it("keeps something for an hour after it starts, or until it ends", () => {
    assert.equal(at("2027-05-07T10:59")?.next?.id, "museu")
    assert.equal(at("2027-05-07T11:00")?.next?.id, "jantar")
    const long = places.map((entry) => (entry.id === "museu" ? { ...entry, dateEnd: "2027-05-07T13:00:00" } : entry))
    assert.equal(todayPlan({ ...all, places: long, now: "2027-05-07T12:30" })?.next?.id, "museu")
  })
  it("drops what was visited", () => {
    const seen = places.map((entry) => (entry.id === "museu" ? { ...entry, visited: true } : entry))
    assert.equal(todayPlan({ ...all, places: seen, now: "2027-05-07T10:10" })?.next?.id, "jantar")
  })
  it("moves to tomorrow after the last thing with a time", () => {
    const plan = at("2027-05-07T21:30")
    assert.deepEqual(ids(plan), ["2027-05-08", "praça", ["voo"]])
    assert.equal(plan?.bed?.id, "casa")
  })
  it("keeps things without a time in a day that has no times", () => {
    const loose = { ...all, places: [place("jardim", "2027-05-07")] }
    assert.equal(todayPlan({ ...loose, now: "2027-05-07T15:00" })?.next?.id, "jardim")
    assert.equal(todayPlan({ ...loose, now: "2027-05-07T20:00" })?.next?.id, "voo")
  })
  it("puts passes with no time last, but never a flight", () => {
    const pass: TransportRow = { ...flight, id: "passe", kind: "Comboio", start: "2027-05-07", end: null }
    const day = { ...all, places: [place("jardim", "2027-05-07")] }
    assert.deepEqual(ids(todayPlan({ ...day, transports: [pass], now: "2027-05-07T09:00" })), ["2027-05-07", "jardim", ["passe"]])
    const untimed = { ...flight, start: "2027-05-07", end: null }
    assert.deepEqual(ids(todayPlan({ ...day, transports: [pass, untimed], now: "2027-05-07T09:00" })), ["2027-05-07", "voo", ["jardim", "passe"]])
  })
  it("still says where to sleep when nothing is planned", () => {
    const plan = todayPlan({ ...all, places: [], transports: [], now: "2027-05-06T12:00" })
    assert.equal(plan?.next, null)
    assert.equal(plan?.bed?.id, "casa")
  })
  it("closes on the last day once everything is over", () => {
    assert.equal(at("2027-05-08T19:30"), null)
  })
  it("does not keep last night's bed on the last day", () => {
    assert.equal(at("2027-05-08T08:00")?.bed, null)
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
