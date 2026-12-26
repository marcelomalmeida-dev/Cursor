import { addDays, compareYmd, timeLabel, ymd } from "./dates.ts"
import { dayPlans, type DayItem, type DayPlan } from "./dayPlan.ts"
import type { PlaceCard } from "./itinerary.ts"
import type { TransportRow, Trip } from "./nextTrip.ts"
import { coversNight, type StayRow } from "./stay.ts"

export type TodayPlan = {
  /** The day on screen: today, or tomorrow once today is over. */
  day: string
  next: DayItem | null
  rest: DayItem[]
  /** Where the coming night is spent. */
  bed: StayRow | null
}

/** From this hour on, something with no time no longer holds the day open. */
const EVENING = "20:00"

function minutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
}

/** Over when its end passes, or an hour after it starts. */
function isOver(item: DayItem, day: string, clock: string): boolean {
  if (!item.time) return false
  const end = item.kind === "place" && ymd(item.row.dateEnd) === day ? timeLabel(item.row.dateEnd) : null
  return minutes(clock) >= (end ? minutes(end) : minutes(item.time) + 60)
}

/** A train pass with no time is something to carry, not something to do next. */
function isPass(item: DayItem): boolean {
  return item.kind === "transport" && !item.time && item.row.kind !== "Voos"
}

/** What can still be done that day. Check-in and check-out only matter here when they have a time. */
function itemsOf({ items, ideas }: DayPlan): DayItem[] {
  return [
    ...items.filter((item) => item.time || (item.kind === "transport" && !isPass(item)) || item.kind === "place"),
    ...ideas.map((row): DayItem => ({ kind: "place", id: row.id, time: null, name: row.name, row })),
    ...items.filter(isPass),
  ].filter((item) => !(item.kind === "place" && item.row.visited))
}

function leftOf(plan: DayPlan, clock: string): DayItem[] {
  const left = itemsOf(plan).filter((item) => !isOver(item, plan.day, clock))
  return left.some((item) => item.time) || clock < EVENING ? left : []
}

/** What the trip opens on from the day before departure. Null when there is nothing left to say. */
export function todayPlan(args: {
  trip: Trip
  places: PlaceCard[]
  stays: StayRow[]
  transports: TransportRow[]
  /** The reader's clock, as 2027-05-07T10:30. */
  now: string
}): TodayPlan | null {
  const { trip, stays, now } = args
  const [today, clock] = [now.slice(0, 10), now.slice(11, 16)]
  const first = ymd(trip.start)
  if (!first) return null
  const last = ymd(trip.end) ?? first
  if (compareYmd(today, addDays(first, -1)) < 0 || compareYmd(today, last) > 0) return null

  const { days } = dayPlans(args)
  const current = days.find((plan) => plan.day === today)
  const left = current ? leftOf(current, clock) : []
  const tomorrow = days.find((plan) => plan.day === addDays(today, 1))
  const later = !left.length && tomorrow ? itemsOf(tomorrow) : []
  const day = later.length || !current ? addDays(today, 1) : today
  const [next = null, ...rest] = left.length ? left : later
  const night = today < first ? first : today
  const bed = night < last ? (stays.find((row) => coversNight(row, night)) ?? null) : null
  return next || bed ? { day, next, rest, bed } : null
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
