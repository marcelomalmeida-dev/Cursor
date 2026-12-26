import tzLookup from "@photostructure/tz-lookup"
import { localClock, ymd } from "./dates.ts"
import type { Spot } from "./cover.ts"
import type { TransportRow } from "./nextTrip.ts"
import { dateValue, type DateWrite, type TransportDraft } from "./tripDrafts.ts"

/** Where the trips start. A time with no zone of its own is read as this one. */
export const HOME_ZONE = "Europe/Lisbon"

/**
 * The time as printed on the ticket: the clock of the zone the date was saved with, not the
 * reader's. Without a zone, an offset already comes with its own digits, and bare UTC is a moment
 * with no clock, read on the `fallback` one.
 */
export function ownClock(value: string | null, timeZone: string | null, fallback = HOME_ZONE): string | null {
  if (!value) return value
  if (!timeZone && /T.*[+-]\d{2}:?\d{2}$/.test(value)) return value.slice(0, 19)
  return localClock(value, timeZone ?? fallback)
}

export function placeZone(spot: Spot | null): string {
  if (!spot) return HOME_ZONE
  try {
    return tzLookup(spot.lat, spot.lon)
  } catch {
    return HOME_ZONE
  }
}

/** The same moment on the clock of another zone. */
export function shiftClock(value: string, from: string, to: string): string {
  if (from === to) return value
  const wanted = Date.parse(`${value}Z`)
  const drift = (moment: number) => Date.parse(`${localClock(new Date(moment).toISOString(), from)}Z`) - moment
  // The second pass is for times near a clock change, where the first offset may be the wrong one.
  const moment = wanted - drift(wanted - drift(wanted))
  return localClock(new Date(moment).toISOString(), to) ?? value
}

type TripDays = { start: string | null; end: string | null }

/** One ticket for the whole trip, there and back. A rental car is collected and left at the destination. */
function isReturnTicket(kind: string | null, out: string | null, back: string | null, trip: TripDays): boolean {
  const [first, last, start, end] = [ymd(trip.start), ymd(trip.end), ymd(out), ymd(back)]
  return kind !== "Carro" && Boolean(first && last && start && end && start <= first && end >= last && start < end)
}

/** What a typed journey becomes: the way out in Portuguese time, anything else in the destination's. */
export function ticketDate(
  draft: Pick<TransportDraft, "kind" | "day" | "time" | "backDay" | "backTime">,
  trip: TripDays,
  zone: string,
): DateWrite | null {
  const { kind, day, time, backDay, backTime } = draft
  const wayOut = kind !== "Carro" && day <= (ymd(trip.start) ?? "")
  const date = dateValue(day, time, backDay, backTime, wayOut && !backDay ? HOME_ZONE : zone)
  if (!date?.timeZone || !isReturnTicket(kind, day, backDay, trip)) return date
  return { ...date, start: shiftClock(date.start, HOME_ZONE, zone) }
}

/** Notion keeps one zone per date, so the way out of a return ticket is read back in Portuguese time. */
export function ticketStart(
  row: Pick<TransportRow, "kind" | "start" | "homeStart" | "zoned" | "end">,
  trip: TripDays,
): string | null {
  const home = row.homeStart ?? row.start
  const wayOut = row.zoned === false && row.kind !== "Carro" && (ymd(home) ?? "") <= (ymd(trip.start) ?? "")
  return wayOut || isReturnTicket(row.kind, home, row.end, trip) ? home : row.start
}
