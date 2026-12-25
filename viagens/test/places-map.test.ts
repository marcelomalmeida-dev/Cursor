import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  boundsOf,
  clusterPins,
  focusPlaces,
  filterYear,
  fitView,
  project,
  yearOf,
  yearsOf,
  type MapPlace,
} from "../shared/placesMap.ts"

const places: MapPlace[] = [
  {
    id: "a",
    name: "Bristol",
    trip: "Bristol & Bath",
    year: "2025",
    date: "2025-11-27",
    category: "Atração",
    visited: true,
    lat: 51.45,
    lon: -2.58,
    address: null,
    image: null,
  },
  {
    id: "b",
    name: "Manchester",
    trip: "Manchester e Liverpool",
    year: "2026",
    date: "2026-12-03",
    category: "Comida",
    visited: false,
    lat: 53.48,
    lon: -2.24,
    address: null,
    image: null,
  },
]

describe("places map", () => {
  it("uses the place year, then the trip year", () => {
    assert.equal(yearOf("2026-12-03T11:50:00.000Z", "2025-01-01"), "2026")
    assert.equal(yearOf(null, "2025-11-27"), "2025")
    assert.equal(yearOf(null, null), null)
  })

  it("keeps past years in the filter list", () => {
    assert.deepEqual(yearsOf(places), ["2025", "2026"])
    assert.equal(filterYear(places, "2025").map((place) => place.id).join(), "a")
    assert.equal(filterYear(places, "todos").length, 2)
  })

  it("fits both cities and clusters a tight pair", () => {
    const bounds = boundsOf(places)
    assert.ok(bounds)
    const view = fitView(bounds, 800, 420)
    assert.ok(view.zoom >= 4 && view.zoom <= 8)
    const a = project(53.48, -2.24, 12)
    const b = project(53.481, -2.241, 12)
    const pins = clusterPins(
      [
        { ...places[1]!, lat: 53.48, lon: -2.24 },
        { ...places[1]!, id: "c", lat: 53.481, lon: -2.241 },
      ],
      12,
    )
    assert.equal(pins.length, 1)
    assert.equal(pins[0]?.places.length, 2)
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 28)
  })

  it("keeps a far coordinate from setting the first view", () => {
    const focused = focusPlaces([
      ...places,
      { ...places[0]!, id: "far", lat: 44.2, lon: -121.4 },
    ])
    assert.equal(focused.some((place) => place.id === "far"), false)
    assert.equal(focused.length, 2)
  })
})
