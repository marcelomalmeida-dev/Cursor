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
  placeLabels,
  tripPins,
} from "../shared/placesMap.ts"

const places: MapPlace[] = [
  {
    id: "a",
    name: "Museu",
    trip: "Lyon",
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
    name: "Mercado",
    trip: "Viena",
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

describe("tripPins", () => {
  const trip = (id: string, lat: number | null, lon: number | null) => ({ id, title: id, start: null, end: null, people: null, lat, lon, cover: null })
  const spot = (tripId: string, lat: number | null, lon: number | null) => ({ tripIds: [tripId], lat, lon })

  it("gives each trip one pin, whatever the places it has", () => {
    const pins = tripPins([trip("porto", 41.1, -8.6), trip("berlim", 52.5, 13.4)], [spot("porto", 41.2, -8.7), spot("porto", 41, -8.5)])
    assert.deepEqual(pins.map((pin) => [pin.name, pin.lat, pin.lon]), [["porto", 41.1, -8.6], ["berlim", 52.5, 13.4]])
  })
  it("uses a place of the trip when the trip has no spot, and leaves out a trip with neither", () => {
    const pins = tripPins([trip("porto", null, null), trip("nada", null, null)], [spot("PORTO", null, null), spot("PORTO", 41, -8.5)])
    assert.deepEqual(pins.map((pin) => [pin.name, pin.lat, pin.lon]), [["porto", 41, -8.5]])
  })
})

describe("placeLabels", () => {
  const pin = (x: number, y: number, name = "Porto") => ({ x, y, name })
  it("writes the name to the right of the pin", () => {
    assert.deepEqual(placeLabels([pin(100, 100)], 800), ["right"])
  })
  it("writes it on the other side at the edge of the map", () => {
    assert.deepEqual(placeLabels([pin(780, 100)], 800), ["left"])
  })
  it("never writes over another name or pin", () => {
    assert.deepEqual(placeLabels([pin(100, 100), pin(130, 100)], 800), ["left", "right"])
  })
  it("leaves a name out when it fits on neither side", () => {
    assert.deepEqual(placeLabels([pin(100, 100), pin(200, 100), pin(150, 100)], 800), ["left", "right", null])
  })
})

describe("fitView in small steps", () => {
  it("gets closer than whole zooms allow", () => {
    const bounds = { minLat: 37, maxLat: 57, minLon: -9, maxLon: 20 }
    const whole = fitView(bounds, 1200, 360)
    const fine = fitView(bounds, 1200, 360, 28, 0.25)
    assert.equal(whole.zoom, 3)
    assert.ok(fine.zoom > 3 && fine.zoom < 5)
  })
})
