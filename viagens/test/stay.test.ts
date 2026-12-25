import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { pickStay, type StayRow } from "../shared/stay.ts"

const stays: StayRow[] = [
  {
    id: "a",
    name: "Bilbao",
    address: "Casco Viejo",
    checkIn: "2027-04-21T15:00:00",
    checkOut: "2027-04-24T11:00:00",
    conditions: "Casa",
    status: "Reservado",
    price: 486,
    paid: 150,
  },
  {
    id: "b",
    name: "San Sebastián",
    address: "Hotel Niza",
    checkIn: "2027-04-24T14:00:00",
    checkOut: "2027-04-27T11:00:00",
    conditions: "Pequeno-almoço",
    status: "Reservado",
    price: 612,
    paid: 0,
  },
]

describe("pickStay", () => {
  it("returns null when no stay is linked", () => {
    assert.equal(pickStay([], "future", "2026-12-25"), null)
  })

  it("picks the next stay for a future trip", () => {
    assert.equal(pickStay(stays, "future", "2026-12-25")?.id, "a")
  })

  it("picks tonight's stay while the trip is ongoing", () => {
    assert.equal(pickStay(stays, "ongoing", "2027-04-22")?.id, "a")
    assert.equal(pickStay(stays, "ongoing", "2027-04-24")?.id, "b")
  })

  it("picks the last stay for a past trip", () => {
    assert.equal(pickStay(stays, "past", "2027-05-01")?.id, "b")
  })
})
