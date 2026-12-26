import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { Trip } from "../shared/nextTrip.ts"
import { travelLog } from "../shared/travelLog.ts"

function trip(id: string, start: string, end: string | null = null): Trip {
  return { id, title: id, start, end, people: null, lat: null, lon: null, cover: null }
}

const past = [trip("b", "2026-05-01", "2026-05-04"), trip("a", "2026-02-01"), trip("c", "2025-12-30", "2026-01-02")]

describe("travelLog", () => {
  it("groups past trips by the year they started, newest first", () => {
    const log = travelLog({ past, stays: [], transports: [], places: [] })
    assert.deepEqual(log.map((year) => [year.year, year.trips.map((row) => row.trip.id)]), [
      ["2026", ["b", "a"]],
      ["2025", ["c"]],
    ])
  })

  it("adds what was recorded per trip and per year", () => {
    const [year] = travelLog({
      past,
      stays: [{ tripIds: ["B"], amount: 100.1 }],
      transports: [
        { tripIds: ["b"], amount: 50.2 },
        { tripIds: ["a"], amount: null },
        { tripIds: ["elsewhere"], amount: 999 },
      ],
      places: [
        { tripIds: ["b"], visited: true, cost: 10, category: "Comida", image: null },
        { tripIds: ["b"], visited: false, cost: null, category: null, image: "https://a.example/1.jpg" },
      ],
    })
    assert.equal(year?.spent, 160.3)
    assert.deepEqual(year?.trips.map((row) => [row.spent, row.places, row.visited]), [[160.3, 2, 1], [null, 0, 0]])
  })

  it("takes what was spent over the estimate of a place, and counts a booking once", () => {
    const [year] = travelLog({
      past,
      stays: [{ tripIds: ["b"], amount: 100 }],
      transports: [{ tripIds: ["b"], amount: 60 }],
      places: [{ tripIds: ["b"], visited: true, cost: 10, category: "Comida", image: null }],
      expenses: [
        { tripIds: ["b"], amount: 42, type: "Restauração", category: "Viagens" },
        { tripIds: ["b"], amount: 100, type: "Estadia", category: "Viagens" },
        { tripIds: ["b"], amount: 65, type: "Transportes", category: "Viagens" },
        { tripIds: ["a"], amount: 7, type: null, category: "Outros" },
      ],
    })
    assert.deepEqual(year?.trips.map((row) => row.spent), [207, 7])
  })

  it("says nothing about cost when nothing was recorded, and nothing about days without an end", () => {
    const log = travelLog({ past, stays: [], transports: [], places: [] })
    assert.equal(log[0]?.spent, null)
    assert.deepEqual(log[0]?.trips.map((row) => row.days), [4, null])
  })

  it("offers the photos of the places, for trips with no cover", () => {
    const place = (image: string | null) => ({ tripIds: ["b"], visited: true, cost: null, category: null, image })
    const [year] = travelLog({ past, stays: [], transports: [], places: [place(null), place("https://a.example/1.jpg"), place("https://a.example/2.jpg")] })
    assert.deepEqual(year?.trips.map((row) => row.photos), [["https://a.example/1.jpg", "https://a.example/2.jpg"], []])
  })
})
