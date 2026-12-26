import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  dateValue,
  draftError,
  parseAmount,
  placeProps,
  stayProps,
  tripProps,
  wishProps,
  transportProps,
} from "../shared/tripDrafts.ts"

const TZ = "Europe/Lisbon"
const TRIP = "3b369d3c-e30a-8000-0000-000000000001"

describe("parseAmount", () => {
  for (const [text, value] of [
    ["", null],
    ["125", 125],
    ["125,5", 125.5],
    ["125.50", 125.5],
    ["1.234,50 €", 1234.5],
    ["1.234", 1234],
    ["1 234,5", 1234.5],
    ["abc", "invalid"],
    ["-5", "invalid"],
    ["1,2,3", "invalid"],
  ] as const) {
    it(`reads "${text}" as ${value}`, () => assert.equal(parseAmount(text), value))
  }
})

describe("dateValue", () => {
  it("is null without a day", () => assert.equal(dateValue("", "10:00", "", "", TZ), null))
  it("writes an all-day value without a zone", () => {
    assert.deepEqual(dateValue("2027-02-14", "", "", "", TZ), { start: "2027-02-14", end: null })
  })
  it("writes a time with its zone", () => {
    assert.deepEqual(dateValue("2027-02-14", "07:30", "", "", TZ), {
      start: "2027-02-14T07:30:00",
      end: null,
      timeZone: TZ,
    })
  })
  it("gives both ends a time when only one has it", () => {
    assert.deepEqual(dateValue("2027-02-14", "15:00", "2027-02-17", "", TZ), {
      start: "2027-02-14T15:00:00",
      end: "2027-02-17T00:00:00",
      timeZone: TZ,
    })
  })
})

describe("property writes", () => {
  it("links a transport to the trip and leaves empty fields out", () => {
    const props = transportProps(
      { name: " Voo de ida ", kind: "Voos", day: "2027-02-14", time: "", backDay: "", backTime: "", cost: "90", paid: "" },
      TRIP,
      { start: "2027-02-14", end: null },
    )
    assert.deepEqual(props, {
      transporte: { type: "title", title: [{ type: "text", text: { content: "Voo de ida" } }] },
      tipo: { type: "select", select: { name: "Voos" } },
      data: { type: "date", date: { start: "2027-02-14", end: null } },
      custo: { type: "number", number: 90 },
      destinos: { type: "relation", relation: [{ id: TRIP }] },
    })
  })
  it("names a transport after its kind when the name is empty", () => {
    const props = transportProps(
      { name: "", kind: "Comboio", day: "2027-02-14", time: "", backDay: "", backTime: "", cost: "", paid: "" },
      TRIP,
      null,
    )
    assert.deepEqual(props.transporte, {
      type: "title",
      title: [{ type: "text", text: { content: "Comboio" } }],
    })
  })
  it("names an unnamed flight in the singular", () => {
    const draft = { name: "", kind: "Voos", day: "2027-02-14", time: "", backDay: "", backTime: "", cost: "", paid: "" }
    assert.deepEqual(transportProps(draft, TRIP, null).transporte, {
      type: "title",
      title: [{ type: "text", text: { content: "Voo" } }],
    })
  })
  it("writes a stay with check-in and check-out", () => {
    const props = stayProps(
      { name: "Hotel", checkIn: "2027-02-14", checkOut: "2027-02-17", price: "300", paid: "0" },
      TRIP,
      TZ,
    )
    assert.deepEqual(props.estadia, { type: "date", date: { start: "2027-02-14", end: "2027-02-17" } })
    assert.deepEqual(props.precoTotal, { type: "number", number: 300 })
    assert.deepEqual(props.pago, { type: "number", number: 0 })
  })
  it("writes a trip with its dates and people", () => {
    assert.deepEqual(tripProps({ name: " Lyon ", start: "2027-05-01", end: "2027-05-04", people: "2" }, TZ), {
      destino: { type: "title", title: [{ type: "text", text: { content: "Lyon" } }] },
      data: { type: "date", date: { start: "2027-05-01", end: "2027-05-04" } },
      pessoas: { type: "number", number: 2 },
    })
  })
  it("writes a wish as an idea, with only what is known", () => {
    const props = wishProps({ name: "Lyon", start: "", end: "", people: "", flights: "95", stay: "", notes: " Companhia X " }, TZ)
    assert.deepEqual(props, {
      destino: { type: "title", title: [{ type: "text", text: { content: "Lyon" } }] },
      estado: { type: "select", select: { name: "Ideia" } },
      voos: { type: "number", number: 95 },
      notas: { type: "rich_text", richText: [{ type: "text", text: { content: "Companhia X" } }] },
    })
  })
  it("writes a place as an idea or confirmed", () => {
    const idea = placeProps({ name: "Museu", day: "", time: "", confirmed: false, category: "" }, TRIP, TZ)
    assert.deepEqual(idea.estado, { type: "select", select: { name: "Ideia" } })
    assert.equal("data" in idea, false)
    assert.equal("categoria" in idea, false)
    const set = placeProps({ name: "Museu", day: "2027-02-15", time: "10:00", confirmed: true, category: "Comida" }, TRIP, TZ)
    assert.deepEqual(set.estado, { type: "select", select: { name: "Confirmado" } })
    assert.deepEqual(set.categoria, { type: "select", select: { name: "Comida" } })
    assert.deepEqual(set.data, {
      type: "date",
      date: { start: "2027-02-15T10:00:00", end: null, timeZone: TZ },
    })
  })
})

describe("draftError", () => {
  const stay = { name: "Hotel", checkIn: "2027-02-14", checkOut: "2027-02-17", price: "", paid: "" }
  const ride = { name: "", kind: "Voos", day: "2027-02-14", time: "", backDay: "", backTime: "", cost: "", paid: "" }
  it("accepts complete drafts", () => {
    assert.equal(draftError({ kind: "stay", draft: stay }), null)
    assert.equal(draftError({ kind: "transport", draft: ride }), null)
    assert.equal(draftError({ kind: "place", draft: { name: "Museu", day: "", time: "", confirmed: false, category: "" } }), null)
  })
  it("refuses a check-out that is not after check-in", () => {
    assert.match(draftError({ kind: "stay", draft: { ...stay, checkOut: "2027-02-14" } }) ?? "", /check-out/i)
  })
  it("refuses a return before the departure", () => {
    assert.match(draftError({ kind: "transport", draft: { ...ride, backDay: "2027-02-13" } }) ?? "", /volta/i)
  })
  it("wants both hours or neither on a return ticket", () => {
    const back = { ...ride, backDay: "2027-02-17" }
    assert.equal(draftError({ kind: "transport", draft: back }), null)
    assert.equal(draftError({ kind: "transport", draft: { ...back, time: "07:30", backTime: "18:00" } }), null)
    assert.match(draftError({ kind: "transport", draft: { ...back, time: "07:30" } }) ?? "", /hora/i)
    assert.match(draftError({ kind: "transport", draft: { ...back, backTime: "18:00" } }) ?? "", /hora/i)
  })
  it("wants a name and dates in order on a trip, and lets a wish go without dates", () => {
    const plan = { name: "Lyon", start: "2027-05-04", end: "2027-05-01", people: "" }
    assert.match(draftError({ kind: "trip", draft: plan }) ?? "", /depois/i)
    assert.ok(draftError({ kind: "trip", draft: { ...plan, start: "", end: "" } }))
    assert.equal(draftError({ kind: "trip", draft: { ...plan, end: "2027-05-04" } }), null)
    assert.ok(draftError({ kind: "trip", draft: { ...plan, end: "2027-05-06", people: "2,5" } }))
    const idea = { name: "Lyon", start: "", end: "", people: "", flights: "", stay: "", notes: "" }
    assert.equal(draftError({ kind: "wish", draft: idea }), null)
    assert.ok(draftError({ kind: "wish", draft: { ...idea, end: "2027-05-04" } }))
    assert.ok(draftError({ kind: "wish", draft: { ...idea, flights: "x" } }))
  })
  it("refuses missing names, dates and bad amounts", () => {
    assert.ok(draftError({ kind: "stay", draft: { ...stay, name: " " } }))
    assert.ok(draftError({ kind: "transport", draft: { ...ride, day: "" } }))
    assert.ok(draftError({ kind: "transport", draft: { ...ride, cost: "x" } }))
    assert.ok(draftError({ kind: "place", draft: { name: "", day: "", time: "", confirmed: false, category: "" } }))
  })
})
