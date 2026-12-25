import { ymd } from "./dates.ts"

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
): { zoom: number; lat: number; lon: number } {
  const lat = (bounds.minLat + bounds.maxLat) / 2
  const lon = (bounds.minLon + bounds.maxLon) / 2
  const usableW = Math.max(width - padding * 2, 80)
  const usableH = Math.max(height - padding * 2, 80)
  let zoom = 2
  for (let next = 16; next >= 2; next -= 1) {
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
