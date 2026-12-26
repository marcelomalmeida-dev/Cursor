import { ymd } from "./dates.ts"
import { normId } from "./ids.ts"
import type { Trip } from "./nextTrip.ts"

export type MapPlace = {
  id: string
  name: string
  trip: string
  year: string | null
  date: string | null
  category: string | null
  visited: boolean
  lat: number | null
  lon: number | null
  address: string | null
  image: string | null
}

export type MapTrip = {
  id: string
  name: string
  start: string | null
}

export function yearOf(placeDate: string | null, tripDate: string | null): string | null {
  const day = ymd(placeDate) ?? ymd(tripDate)
  return day ? day.slice(0, 4) : null
}

export function yearsOf(places: MapPlace[]): string[] {
  return [...new Set(places.map((place) => place.year).filter((year): year is string => Boolean(year)))].sort()
}

export function filterYear(places: MapPlace[], year: string): MapPlace[] {
  if (year === "todos") return places
  return places.filter((place) => place.year === year)
}

export function project(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const scale = 256 * 2 ** zoom
  const x = ((lon + 180) / 360) * scale
  const sin = Math.sin((lat * Math.PI) / 180)
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
  return { x, y }
}

export function unproject(x: number, y: number, zoom: number): { lat: number; lon: number } {
  const scale = 256 * 2 ** zoom
  const lon = (x / scale) * 360 - 180
  const n = Math.PI - (2 * Math.PI * y) / scale
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n))
  return { lat, lon }
}

export type Bounds = {
  minLat: number
  maxLat: number
  minLon: number
  maxLon: number
}

/** Places that sit with the main group. A bad coordinate stays on the map, but it does not pull the first view across the world. */
export function focusPlaces(places: MapPlace[]): MapPlace[] {
  const pinned = places.filter((place) => place.lat !== null && place.lon !== null)
  if (pinned.length < 3) return pinned
  const lats = pinned.map((place) => place.lat!).sort((a, b) => a - b)
  const lons = pinned.map((place) => place.lon!).sort((a, b) => a - b)
  const midLat = lats[Math.floor(lats.length / 2)]!
  const midLon = lons[Math.floor(lons.length / 2)]!
  const near = pinned.filter(
    (place) => Math.abs(place.lat! - midLat) < 8 && Math.abs(place.lon! - midLon) < 8,
  )
  return near.length >= pinned.length / 2 ? near : pinned
}

export function boundsOf(places: MapPlace[]): Bounds | null {
  const pinned = places.filter(
    (place): place is MapPlace & { lat: number; lon: number } =>
      place.lat !== null && place.lon !== null,
  )
  if (!pinned.length) return null
  return {
    minLat: Math.min(...pinned.map((place) => place.lat)),
    maxLat: Math.max(...pinned.map((place) => place.lat)),
    minLon: Math.min(...pinned.map((place) => place.lon)),
    maxLon: Math.max(...pinned.map((place) => place.lon)),
  }
}

export function fitView(
  bounds: Bounds,
  width: number,
  height: number,
  padding = 48,
  step = 1,
): { zoom: number; lat: number; lon: number } {
  const lat = (bounds.minLat + bounds.maxLat) / 2
  const lon = (bounds.minLon + bounds.maxLon) / 2
  const usableW = Math.max(width - padding * 2, 80)
  const usableH = Math.max(height - padding * 2, 80)
  let zoom = 2
  for (let next = 16; next >= 2; next -= step) {
    const a = project(bounds.maxLat, bounds.minLon, next)
    const b = project(bounds.minLat, bounds.maxLon, next)
    if (Math.abs(b.x - a.x) <= usableW && Math.abs(b.y - a.y) <= usableH) {
      zoom = next
      break
    }
  }
  return { zoom, lat, lon }
}

export type Pin = {
  id: string
  x: number
  y: number
  places: MapPlace[]
}

export function clusterPins(
  places: Array<MapPlace & { lat: number; lon: number }>,
  zoom: number,
  radius = 28,
): Pin[] {
  const pins: Pin[] = []
  for (const place of places) {
    const point = project(place.lat, place.lon, zoom)
    const hit = pins.find((pin) => Math.hypot(pin.x - point.x, pin.y - point.y) <= radius)
    if (hit) {
      hit.places.push(place)
      hit.x = (hit.x * (hit.places.length - 1) + point.x) / hit.places.length
      hit.y = (hit.y * (hit.places.length - 1) + point.y) / hit.places.length
    } else {
      pins.push({ id: place.id, x: point.x, y: point.y, places: [place] })
    }
  }
  return pins
}

/** One pin per trip, where the trip says it is or, failing that, at one of its places. */
export function tripPins(
  trips: Trip[],
  places: Array<{ tripIds: string[]; lat: number | null; lon: number | null }>,
): MapPlace[] {
  return trips.flatMap((trip) => {
    const id = normId(trip.id)
    const hasSpot = (row: { lat: number | null; lon: number | null }) => row.lat !== null && row.lon !== null
    const spot = hasSpot(trip)
      ? trip
      : places.find((place) => hasSpot(place) && place.tripIds.some((entry) => normId(entry) === id))
    if (!spot) return []
    return {
      id: trip.id,
      name: trip.title || "Viagem",
      trip: trip.title,
      year: null,
      date: null,
      category: null,
      visited: true,
      lat: spot.lat,
      lon: spot.lon,
      address: null,
      image: null,
    }
  })
}

export type LabelSide = "right" | "left"

const PIN_REACH = 9
const LABEL_REACH = 10

/** The side of each pin where its name fits without covering another name or pin, or null when neither does. */
export function placeLabels(pins: Array<{ x: number; y: number; name: string }>, width: number): Array<LabelSide | null> {
  type Box = { left: number; right: number; top: number; bottom: number }
  const dots = pins.map(({ x, y }): Box => ({ left: x - PIN_REACH, right: x + PIN_REACH, top: y - PIN_REACH, bottom: y + PIN_REACH }))
  const taken: Box[] = []
  const hits = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  return pins.map(({ x, y, name }, index) => {
    // About as wide as the letters get, so a name may be left out but never overlaps.
    const length = name.length * 7.3 + 10
    const box = (side: LabelSide): Box => ({
      left: side === "right" ? x + PIN_REACH : x - PIN_REACH - length,
      right: side === "right" ? x + PIN_REACH + length : x - PIN_REACH,
      top: y - LABEL_REACH,
      bottom: y + LABEL_REACH,
    })
    const side = (["right", "left"] as const).find((entry) => {
      const next = box(entry)
      if (next.left < 0 || next.right > width) return false
      return !dots.some((dot, other) => other !== index && hits(next, dot)) && !taken.some((other) => hits(next, other))
    })
    if (side) taken.push(box(side))
    return side ?? null
  })
}
