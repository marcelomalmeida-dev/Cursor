import { addDays, compareYmd, timeLabel, ymd } from "./dates.ts"
import type { DayItem, DayPlan } from "./dayPlan.ts"
import type { PlaceCard } from "./itinerary.ts"
import type { Trip } from "./nextTrip.ts"

export type AgendaEntry = { item: DayItem; state: "over" | "next" | "later" }

function minutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
}

/** Over when it was seen, when its end passes, or an hour after it starts. */
function isOver(item: DayItem, day: string, clock: string): boolean {
  if (item.kind === "place" && item.row.visited) return true
  if (!item.time) return false
  const end = item.kind === "place" && ymd(item.row.dateEnd) === day ? timeLabel(item.row.dateEnd) : null
  return minutes(clock) >= (end ? minutes(end) : minutes(item.time) + 60)
}

/** From the day before departure to the last day. */
export function onTheRoad(trip: Pick<Trip, "start" | "end">, today: string): boolean {
  const first = ymd(trip.start)
  if (!first) return false
  return compareYmd(today, addDays(first, -1)) >= 0 && compareYmd(today, ymd(trip.end) ?? first) <= 0
}

/** Today during the trip. Before it, the day it starts. */
export function openingDay(days: string[], today: string): string | null {
  return days.includes(today) ? today : (days[0] ?? null)
}

/** Everything the day has, in order, with what is over and what comes next. `now` is as 2027-05-07T10:30. */
export function dayAgenda({ day, items, ideas }: DayPlan, now: string): AgendaEntry[] {
  const [today, clock] = [now.slice(0, 10), now.slice(11, 16)]
  const all: DayItem[] = [
    ...items,
    ...ideas.map((row): DayItem => ({ kind: "place", id: row.id, time: null, name: row.name, row })),
  ]
  const over = (item: DayItem) => day < today || (day === today && isOver(item, day, clock))
  const next = day === today ? all.find((item) => item.time && !over(item)) : undefined
  return all.map((item) => ({ item, state: over(item) ? "over" : item === next ? "next" : "later" }))
}

type Spotted = PlaceCard & { lat: number | null; lon: number | null }

const FOOD = "Comida"
const NEAR_KM = 2

function kmBetween(a: Spotted, b: Spotted): number {
  if (a.lat === null || a.lon === null || b.lat === null || b.lon === null) return Infinity
  const rad = Math.PI / 180
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  const y = (b.lat - a.lat) * rad
  return Math.hypot(x, y) * 6371
}

/** Up to three saved places to eat with no date, within walking distance of what the day has. */
export function nearbyFood<Place extends Spotted>(places: Place[], ofTheDay: Spotted[]): Place[] {
  return places
    .filter((place) => place.category === FOOD && !place.dateStart && !place.visited)
    .map((place) => ({ place, km: Math.min(...ofTheDay.map((spot) => kmBetween(place, spot))) }))
    .filter(({ km }) => km <= NEAR_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, 3)
    .map(({ place }) => place)
}
