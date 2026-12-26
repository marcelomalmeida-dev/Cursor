import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { addDraft, applyPatches, applyRemoved, stillWaiting, isLanded, mergeCreated } from "../blocks/next-trip/src/local.ts"
import type { TripPlace, TripRows } from "../blocks/next-trip/src/model.ts"

function place(over: Partial<TripPlace> = {}): TripPlace {
  return {
    id: "p1",
    name: "Museu",
    dateStart: null,
    dateEnd: null,
    status: "Ideia",
    visited: false,
    cost: null,
    category: null,
    transport: null,
    areaIds: [],
    lat: null,
    lon: null,
    address: null,
    image: null,
    cuisines: [],
    ...over,
  }
}

function ready<T>(rows: T[]) {
  return { rows, total: rows.length, capped: false, hasMore: false, status: "ready" as const }
}

const empty = (): TripRows => ({ stays: ready([]), transports: ready([]), places: ready([]) })
const draft = { kind: "place", draft: { name: "Museu", day: "2027-02-15", time: "10:00", confirmed: true, category: "Comida" } } as const

describe("rows created here", () => {
  it("shows a saved form before Notion sends it back", () => {
    const rows = addDraft(empty(), "p1", draft, "Europe/Lisbon")
    assert.equal(rows.places.rows[0]?.name, "Museu")
    assert.equal(rows.places.rows[0]?.dateStart, "2027-02-15T10:00:00")
  })

  it("never shows it twice once Notion sends the real row", () => {
    const live = { ...empty(), places: ready([place({ name: "Museu real" })]) }
    const merged = mergeCreated(live, [{ id: "p1", tripId: "t", entry: draft }], "t", "Europe/Lisbon")
    assert.deepEqual(merged.places.rows.map((row) => row.name), ["Museu real"])
  })

  it("lets go of it once delivered, so a deleted row stays deleted", () => {
    const created = [{ id: "p1", tripId: "t", entry: draft }]
    assert.equal(stillWaiting(created, empty()), created)
    assert.deepEqual(stillWaiting(created, { ...empty(), places: ready([place()]) }), [])
  })

  it("does not make a source that never arrived look known", () => {
    const silent = { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const }
    const rows = addDraft({ ...empty(), places: silent }, "p1", draft, "Europe/Lisbon")
    assert.equal(rows.places.rows.length, 1)
    assert.equal(rows.places.total, 0)
  })

  it("keeps it on the trip it was made for", () => {
    const merged = mergeCreated(empty(), [{ id: "p1", tripId: "other", entry: draft }], "t", "Europe/Lisbon")
    assert.equal(merged.places.rows.length, 0)
  })
})

describe("changes not yet confirmed", () => {
  it("applies on top of the live row", () => {
    const rows = applyPatches([place()], new Map([["p1", { dateStart: "2027-02-16", dateEnd: null }]]))
    assert.equal(rows[0]?.dateStart, "2027-02-16")
  })

  it("has landed when Notion returns the same day and time with an offset", () => {
    const patch = { dateStart: "2027-02-16T10:00:00", dateEnd: null }
    assert.equal(isLanded(place({ dateStart: "2027-02-16T10:00:00.000+00:00" }), patch), true)
    assert.equal(isLanded(place({ dateStart: "2027-02-15T10:00:00.000+00:00" }), patch), false)
    assert.equal(isLanded(place(), { visited: true }), false)
    assert.equal(isLanded(place({ visited: true }), { visited: true }), true)
  })
})

describe("applyRemoved", () => {
  const [a, b] = [place({ id: "a" }), place({ id: "b" })]
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id)

  it("hides what was deleted here before the live query notices", () => {
    assert.deepEqual(ids(applyRemoved([a, b], new Map([["a", { row: a, back: false }]]))), ["b"])
  })

  it("shows an undone one again before the live query does, and never twice", () => {
    const back = new Map([["a", { row: a, back: true }]])
    assert.deepEqual(ids(applyRemoved([b], back)), ["b", "a"])
    assert.deepEqual(ids(applyRemoved([a, b], back)), ["a", "b"])
  })
})
