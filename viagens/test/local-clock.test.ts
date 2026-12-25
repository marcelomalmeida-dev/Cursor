import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { localClock } from "../shared/dates.ts"

describe("localClock", () => {
  const TZ = "Europe/Lisbon"
  it("reads UTC as the clock on the wall, in summer and winter", () => {
    assert.equal(localClock("2027-04-22T09:30:00.000Z", TZ), "2027-04-22T10:30:00")
    assert.equal(localClock("2027-02-14T09:30:00.000Z", TZ), "2027-02-14T09:30:00")
  })
  it("gives the same answer when Notion sends the offset", () => {
    assert.equal(localClock("2027-04-22T10:30:00.000+01:00", TZ), "2027-04-22T10:30:00")
  })
  it("moves the day when the clock crosses midnight", () => {
    assert.equal(localClock("2027-04-22T23:30:00Z", TZ), "2027-04-23T00:30:00")
  })
  it("leaves days and unzoned times alone", () => {
    assert.equal(localClock("2027-04-22", TZ), "2027-04-22")
    assert.equal(localClock("2027-04-22T10:30:00", TZ), "2027-04-22T10:30:00")
    assert.equal(localClock(null, TZ), null)
  })
})
