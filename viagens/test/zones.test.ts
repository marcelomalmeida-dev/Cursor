import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { ownClock, placeZone, shiftClock, ticketDate, ticketStart } from "../shared/zones.ts"

const HOME = "Europe/Lisbon"

describe("ownClock", () => {
  it("reads the clock of the zone the date was saved with", () => {
    assert.equal(ownClock("2027-05-06T10:30:00.000Z", "Europe/Paris"), "2027-05-06T12:30:00")
  })
  it("keeps the digits when only an offset arrives", () => {
    assert.equal(ownClock("2027-05-06T12:30:00.000+02:00", null), "2027-05-06T12:30:00")
  })
  it("reads bare UTC as Portuguese time, wherever the reader is", () => {
    assert.equal(ownClock("2027-05-06T10:30:00.000Z", null), "2027-05-06T11:30:00")
  })
  it("reads bare UTC on the clock of the destination when it is known", () => {
    assert.equal(ownClock("2027-05-12T16:10:00.000Z", null, "Europe/Paris"), "2027-05-12T18:10:00")
    assert.equal(ownClock("2027-05-12T18:10:00.000+02:00", null, "Asia/Tokyo"), "2027-05-12T18:10:00")
  })
  it("leaves days alone", () => {
    assert.equal(ownClock("2027-05-06", "Europe/Paris"), "2027-05-06")
    assert.equal(ownClock(null, null), null)
  })
})

describe("placeZone", () => {
  it("finds the zone of a spot", () => {
    assert.equal(placeZone({ lat: 44.84, lon: -0.58 }), "Europe/Paris")
  })
  it("falls back to Portuguese time", () => {
    assert.equal(placeZone(null), HOME)
    assert.equal(placeZone({ lat: 999, lon: 0 }), HOME)
  })
})

describe("shiftClock", () => {
  it("says the same moment on another clock, in winter and summer", () => {
    assert.equal(shiftClock("2027-02-09T06:05:00", HOME, "Europe/Paris"), "2027-02-09T07:05:00")
    assert.equal(shiftClock("2027-05-06T23:30:00", HOME, "Europe/Paris"), "2027-05-07T00:30:00")
    assert.equal(shiftClock("2027-05-06T10:00:00", "America/New_York", HOME), "2027-05-06T15:00:00")
  })
})

const trip = { start: "2027-05-06", end: "2027-05-12" }
const PARIS = "Europe/Paris"
const draft = { kind: "Voos", day: "2027-05-06", time: "07:30", backDay: "", backTime: "" }

describe("ticketDate", () => {
  it("reads the outbound trip as Portuguese time", () => {
    assert.deepEqual(ticketDate(draft, trip, PARIS), { start: "2027-05-06T07:30:00", end: null, timeZone: HOME })
  })
  it("reads any other trip as the time of the destination", () => {
    assert.equal(ticketDate({ ...draft, day: "2027-05-12" }, trip, PARIS)?.timeZone, PARIS)
    assert.equal(ticketDate({ ...draft, kind: "Carro" }, trip, PARIS)?.timeZone, PARIS)
  })
  it("saves a return ticket as two real moments, each typed in its own time", () => {
    assert.deepEqual(ticketDate({ ...draft, backDay: "2027-05-12", backTime: "18:10" }, trip, PARIS), {
      start: "2027-05-06T08:30:00",
      end: "2027-05-12T18:10:00",
      timeZone: PARIS,
    })
  })
  it("keeps days as days", () => {
    assert.deepEqual(ticketDate({ ...draft, time: "", backDay: "2027-05-12" }, trip, PARIS), {
      start: "2027-05-06",
      end: "2027-05-12",
    })
  })
})

describe("ticketStart", () => {
  const row = { kind: "Voos", start: "2027-05-06T08:30:00", homeStart: "2027-05-06T07:30:00", end: "2027-05-12T18:10:00" }
  it("shows the way out of a return ticket in Portuguese time", () => {
    assert.equal(ticketStart(row, trip), "2027-05-06T07:30:00")
  })
  it("shows it on the right day when the other clock is past midnight", () => {
    assert.equal(
      ticketStart({ ...row, start: "2027-05-07T00:30:00", homeStart: "2027-05-06T23:30:00" }, trip),
      "2027-05-06T23:30:00",
    )
  })
  it("reads a way out with no zone of its own as Portuguese time", () => {
    const single = { ...row, end: null, zoned: false }
    assert.equal(ticketStart(single, trip), "2027-05-06T07:30:00")
    assert.equal(ticketStart({ ...single, kind: "Carro" }, trip), row.start)
    assert.equal(ticketStart({ ...single, start: "2027-05-12T18:10:00", homeStart: "2027-05-12T17:10:00" }, trip), "2027-05-12T18:10:00")
  })
  it("leaves a rental car and single journeys in their own time", () => {
    assert.equal(ticketStart({ ...row, kind: "Carro" }, trip), row.start)
    assert.equal(ticketStart({ ...row, end: null }, trip), row.start)
    assert.equal(ticketStart({ ...row, end: "2027-05-08T18:10:00" }, trip), row.start)
  })
})
