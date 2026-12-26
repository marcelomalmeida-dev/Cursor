import { project } from "./placesMap.ts"

export type Spot = { lat: number; lon: number }

export type Tile = { url: string; left: number; top: number }

/** The photos a trip could show, best first. The next one is used when one does not load. */
export function coverList(...urls: Array<string | null | undefined>): string[] {
  return [...new Set(urls.filter((url): url is string => Boolean(url)))]
}

/** Notion signs the address of a file again each time the rows are read. The photo is the same. */
export function photoKey(url: string): string {
  return SIGNED.test(url) ? url.split("?")[0]! : url.replace(/#kept$/, "")
}

const SIGNED = /^https?:.*[?&](X-Amz-Signature|Signature|signature)=/

/** Left on a signed address for it to be worth using: it still has to load. */
const SPARE_MS = 5 * 60_000

/** The address to keep for later. A signed one works for about an hour, and after that only its name stays. */
export function keptUrl(url: string, now = Date.now()): string {
  return SIGNED.test(url) && expiresAt(url) - now < SPARE_MS ? `${photoKey(url)}#kept` : url
}

/** 0 when the address does not say. */
function expiresAt(url: string): number {
  const [, day, time] = /[?&]X-Amz-Date=(\d{8})T(\d{6})Z/.exec(url) ?? []
  const [, seconds] = /[?&]X-Amz-Expires=(\d+)/.exec(url) ?? []
  if (!day || !time || !seconds) return 0
  const signed = `${day.replace(/(....)(..)(..)/, "$1-$2-$3")}T${time.replace(/(..)(..)(..)/, "$1:$2:$3")}Z`
  return Date.parse(signed) + Number(seconds) * 1000
}

/** Names a photo without being able to load it. Only a copy already on this device can stand in for it. */
export function isKeptUrl(url: string): boolean {
  return url.endsWith("#kept")
}

/** The rows just read, with the earlier object wherever nothing changed. The same list when nothing did at all. */
export function keepRows<Row extends { id: string; image: string | null }>(before: Row[], after: Row[]): Row[] {
  const print = (row: Row) => JSON.stringify({ ...row, image: row.image && photoKey(row.image) })
  const known = new Map(before.map((row) => [row.id, row]))
  const rows = after.map((row) => {
    const earlier = known.get(row.id)
    return earlier && print(earlier) === print(row) ? earlier : row
  })
  return rows.length === before.length && rows.every((row, index) => row === before[index]) ? before : rows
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
