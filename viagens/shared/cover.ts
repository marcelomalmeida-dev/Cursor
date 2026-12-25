import { project } from "./placesMap.ts"

export type Spot = { lat: number; lon: number }

export type Tile = { url: string; left: number; top: number }

/** The photos a trip could show, best first. The next one is used when one does not load. */
export function coverList(...urls: Array<string | null | undefined>): string[] {
  return [...new Set(urls.filter((url): url is string => Boolean(url)))]
}

export function spotOf(place: { lat: number | null; lon: number | null } | null | undefined): Spot | null {
  return place && place.lat !== null && place.lon !== null ? { lat: place.lat, lon: place.lon } : null
}

/** The map tiles behind a box of this size, placed from its centre, where the spot is. */
export function tilesAround(spot: Spot, zoom: number, width: number, height: number): Tile[] {
  const centre = project(spot.lat, spot.lon, zoom)
  const limit = 2 ** zoom
  const tiles: Tile[] = []
  for (let x = Math.floor((centre.x - width / 2) / 256); x * 256 < centre.x + width / 2; x += 1) {
    for (let y = Math.floor((centre.y - height / 2) / 256); y * 256 < centre.y + height / 2; y += 1) {
      if (y < 0 || y >= limit) continue
      const wrapped = ((x % limit) + limit) % limit
      tiles.push({
        url: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${y}.png`,
        left: x * 256 - centre.x,
        top: y * 256 - centre.y,
      })
    }
  }
  return tiles
}
