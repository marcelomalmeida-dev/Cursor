import { eachDay, ymd } from "./dates.ts"

export type PlaceCard = {
  id: string
  name: string
  dateStart: string | null
  dateEnd: string | null
  status: string | null
  visited: boolean
  cost: number | null
  category: string | null
  transport: string | null
  areaIds: string[]
}

export type DayBucket = {
  key: string
  day: string | null
  places: PlaceCard[]
}

export const UNSCHEDULED = "unscheduled"

export function bucketPlaces(
  places: PlaceCard[],
  tripStart: string | null,
  tripEnd: string | null,
): DayBucket[] {
  const start = ymd(tripStart)
  const end = ymd(tripEnd) ?? start
  const days = start && end ? eachDay(start, end) : []
  const buckets: DayBucket[] = days.map((day) => ({ key: day, day, places: [] }))
  const tray: DayBucket = { key: UNSCHEDULED, day: null, places: [] }
  const byDay = new Map(buckets.map((bucket) => [bucket.key, bucket]))

  for (const place of places) {
    const day = ymd(place.dateStart)
    const bucket = day ? byDay.get(day) : undefined
    if (bucket) bucket.places.push(place)
    else tray.places.push(place)
  }

  const sortCards = (a: PlaceCard, b: PlaceCard) => {
    const left = a.dateStart ?? ""
    const right = b.dateStart ?? ""
    if (left !== right) return left < right ? -1 : 1
    return a.name.localeCompare(b.name, "pt")
  }
  for (const bucket of buckets) bucket.places.sort(sortCards)
  tray.places.sort(sortCards)
  return [...buckets, tray]
}

export type PlaceFilter = "todos" | "confirmados" | "por-visitar"

export function filterPlaces(places: PlaceCard[], filter: PlaceFilter): PlaceCard[] {
  if (filter === "confirmados") {
    return places.filter((place) => place.status === "Confirmado")
  }
  if (filter === "por-visitar") {
    return places.filter((place) => !place.visited)
  }
  return places
}

/**
 * Move a place onto a trip day, keeping any existing time.
 * `day === null` clears Data (Por agendar).
 */
export function movePlaceDate(
  currentStart: string | null,
  currentEnd: string | null,
  day: string | null,
): { start: string; end: string | null } | null {
  if (!day) return null
  if (!currentStart) return { start: day, end: null }
  if (!currentStart.includes("T")) {
    return { start: day, end: currentEnd && !currentEnd.includes("T") ? day : null }
  }
  const start = `${day}${currentStart.slice(10)}`
  if (!currentEnd || !currentEnd.includes("T")) return { start, end: null }
  const startDay = ymd(currentStart)
  const endDay = ymd(currentEnd)
  if (!startDay || !endDay) return { start, end: `${day}${currentEnd.slice(10)}` }
  const shift =
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${startDay}T00:00:00Z`)) / 86_400_000
  const nextEndDay = new Date(`${endDay}T00:00:00Z`)
  nextEndDay.setUTCDate(nextEndDay.getUTCDate() + shift)
  return { start, end: `${nextEndDay.toISOString().slice(0, 10)}${currentEnd.slice(10)}` }
}
