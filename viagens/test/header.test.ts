import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { buildHeader } from "../blocks/trip-header/src/model.ts"
import { sampleHeader } from "../blocks/trip-header/src/sample.ts"

describe("buildHeader", () => {
  it("builds the rich Bilbao sample", () => {
    const sample = sampleHeader("bilbao")
    const model = buildHeader({
      trip: sample.trip.rows[0]!,
      stays: sample.stays.rows,
      transports: sample.transports.rows,
      places: sample.places.rows,
      today: "2026-12-25",
    })
    assert.equal(model.status.phase, "future")
    assert.equal(model.stay?.name, "Apartamento Casco Viejo")
    assert.equal(model.places.confirmed, 4)
    assert.equal(model.places.planned, 6)
    assert.ok(model.costs.total > 0)
    assert.equal(model.costs.perPerson, model.costs.total / 3)
  })

  it("shows the empty 2027 stay state", () => {
    const sample = sampleHeader("basileia")
    const model = buildHeader({
      trip: sample.trip.rows[0]!,
      stays: sample.stays.rows,
      transports: sample.transports.rows,
      places: sample.places.rows,
      today: "2026-12-25",
    })
    assert.equal(model.stayEmpty, true)
    assert.equal(model.stay, null)
    assert.equal(model.places.planned, 0)
    assert.equal(model.costs.total, 0)
    assert.equal(model.costs.perPerson, null)
  })
})
