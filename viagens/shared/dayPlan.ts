import { timeLabel, ymd } from "./dates.ts"
import { bucketPlaces, UNSCHEDULED, type PlaceCard } from "./itinerary.ts"
import type { TransportRow, Trip } from "./nextTrip.ts"
import { coversNight, type StayRow } from "./stay.ts"

/** "back" is a return ticket on the last day; "arrival" is any other landing on a later day. */
export type Leg = "out" | "back" | "arrival"

export type DayItem =
  | { kind: "transport"; id: string; time: string | null; name: string; row: TransportRow; leg: Leg }
  | { kind: "check-in" | "check-out"; id: string; time: string | null; name: string; row: StayRow }
  | { kind: "place"; id: string; time: string | null; name: string; row: PlaceCard }

export type DayPlan = {
  day: string
  items: DayItem[]
  ideas: PlaceCard[]
  night: StayRow | null
}

const UNTIMED_ORDER = { "check-out": 0, transport: 1, "check-in": 2, place: 3 }

function byTime(a: DayItem, b: DayItem): number {
  if (a.time !== b.time) {
    if (!a.time) return 1
    if (!b.time) return -1
    return a.time < b.time ? -1 : 1
  }
  return UNTIMED_ORDER[a.kind] - UNTIMED_ORDER[b.kind] || a.name.localeCompare(b.name, "pt")
}

/** Something with a time, a confirmation or a visit is part of the day. The rest is an idea. */
function isFirm(place: PlaceCard): boolean {
  return place.visited || place.status === "Confirmado" || timeLabel(place.dateStart) !== null
}

function transportOn(row: TransportRow, day: string, firstDay: string, lastDay: string): DayItem | null {
  const leaves = ymd(row.start) === day
  const at = leaves ? row.start : ymd(row.end) === day ? row.end : null
  if (!at) return null
  const isBack = day === lastDay && (ymd(row.start) ?? "") >= firstDay
  const leg = leaves ? "out" : isBack ? "back" : "arrival"
  return { kind: "transport", id: row.id, time: timeLabel(at), name: row.name, row, leg }
}

export function dayPlans(args: {
  trip: Trip
  places: PlaceCard[]
  stays: StayRow[]
  transports: TransportRow[]
}): { days: DayPlan[]; loose: PlaceCard[] } {
  const { trip, places, stays, transports } = args
  const buckets = bucketPlaces(places, trip.start, trip.end)
  const firstDay = ymd(trip.start) ?? ""
  const lastDay = ymd(trip.end) ?? firstDay
  const days = buckets
    .filter((bucket): bucket is typeof bucket & { day: string } => bucket.day !== null)
    .map(({ day, places: dayPlaces }): DayPlan => {
      const items: DayItem[] = dayPlaces
        .filter(isFirm)
        .map((row) => ({ kind: "place", id: row.id, time: timeLabel(row.dateStart), name: row.name, row }))
      for (const row of transports) {
        const item = transportOn(row, day, firstDay, lastDay)
        if (item) items.push(item)
      }
      for (const row of stays) {
        if (ymd(row.checkIn) === day) {
          items.push({ kind: "check-in", id: row.id, time: timeLabel(row.checkIn), name: row.name, row })
        }
        if (ymd(row.checkOut) === day) {
          items.push({ kind: "check-out", id: row.id, time: timeLabel(row.checkOut), name: row.name, row })
        }
      }
      return {
        day,
        items: items.sort(byTime),
        ideas: dayPlaces.filter((row) => !isFirm(row)),
        night: day === lastDay ? null : (stays.find((row) => coversNight(row, day)) ?? null),
      }
    })
  return { days, loose: buckets.find((bucket) => bucket.key === UNSCHEDULED)?.places ?? [] }
}
