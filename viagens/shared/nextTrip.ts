import { addDays, eachDay, ymd } from "./dates.ts"
import { normId } from "./ids.ts"
import { coversNight, type StayRow } from "./stay.ts"
import { tripStatus } from "./tripStatus.ts"

export type Trip = {
  id: string
  title: string
  start: string | null
  end: string | null
  people: number | null
  lat: number | null
  lon: number | null
}

export type TransportRow = {
  id: string
  name: string
  kind: string | null
  start: string | null
  end: string | null
  cost: number | null
  paid: number | null
}

export type Wish = {
  id: string
  name: string
  status: string | null
  start: string | null
  end: string | null
  flights: number | null
  stay: number | null
  tripIds: string[]
}

export type TripSplit = { upcoming: Trip[]; past: Trip[]; undated: Trip[] }

/** From this many days out, the day plan leads instead of what is missing. */
export const DAYS_LEAD = 14

function firstDay(trip: Trip): string {
  return ymd(trip.start) ?? ""
}

function lastDay(trip: Trip): string {
  return ymd(trip.end) ?? firstDay(trip)
}

export function splitTrips(trips: Trip[], today: string): TripSplit {
  const dated = trips
    .filter((trip) => ymd(trip.start))
    .sort((a, b) => firstDay(a).localeCompare(firstDay(b)) || a.title.localeCompare(b.title, "pt"))
  return {
    upcoming: dated.filter((trip) => lastDay(trip) >= today),
    past: dated.filter((trip) => lastDay(trip) < today).reverse(),
    undated: trips
      .filter((trip) => !ymd(trip.start))
      .sort((a, b) => a.title.localeCompare(b.title, "pt")),
  }
}

/** A click wins, then the page that holds the block, then the next trip. */
export function pickTrip(
  split: TripSplit,
  containingId: string | null,
  chosenId: string | null,
): Trip | null {
  const all = [...split.upcoming, ...split.past, ...split.undated]
  const find = (id: string | null) =>
    id ? all.find((trip) => normId(trip.id) === normId(id)) : undefined
  return find(chosenId) ?? find(containingId) ?? split.upcoming[0] ?? null
}

export type Lead = "missing" | "days" | "today" | "done"

export function leadOf(trip: Trip, today: string): Lead {
  const status = tripStatus(trip.start, trip.end, today)
  if (status.phase === "past") return "done"
  if (status.phase === "ongoing") return "today"
  return status.daysUntil !== null && status.daysUntil <= DAYS_LEAD ? "days" : "missing"
}

export type Gap =
  | { kind: "dates" }
  | { kind: "transport-out"; day: string }
  | { kind: "transport-back"; day: string }
  | { kind: "nights"; from: string; to: string; nights: number }
  | { kind: "people" }
  | { kind: "pay"; amount: number }

function travelsOn(row: TransportRow, day: string): boolean {
  return ymd(row.start) === day || ymd(row.end) === day
}

function openNights(trip: Trip, stays: StayRow[], today: string): Gap[] {
  const start = firstDay(trip)
  const end = lastDay(trip)
  if (end <= start) return []
  const open = eachDay(start, addDays(end, -1)).filter(
    (night) => night >= today && !stays.some((stay) => coversNight(stay, night)),
  )
  const gaps: Array<Extract<Gap, { kind: "nights" }>> = []
  for (const night of open) {
    const last = gaps[gaps.length - 1]
    if (last && last.to === night) {
      last.to = addDays(night, 1)
      last.nights += 1
    } else {
      gaps.push({ kind: "nights", from: night, to: addDays(night, 1), nights: 1 })
    }
  }
  return gaps
}

/** What still has to happen for the trip to be complete, in the order it is shown. */
export function tripGaps(args: {
  trip: Trip
  stays: StayRow[]
  transports: TransportRow[]
  today: string
}): Gap[] {
  const { trip, stays, transports, today } = args
  const start = firstDay(trip)
  const end = lastDay(trip)
  const gaps: Gap[] = []
  if (!start) gaps.push({ kind: "dates" })
  if (start && end >= today) {
    const travels = (day: string) => transports.some((row) => travelsOn(row, day))
    if (start >= today && !travels(start)) gaps.push({ kind: "transport-out", day: start })
    if (end > start && !travels(end)) gaps.push({ kind: "transport-back", day: end })
    gaps.push(...openNights(trip, stays, today))
    if (!trip.people || trip.people < 1) gaps.push({ kind: "people" })
  }
  const amount = leftToPay(stays, transports)
  if (amount > 0) gaps.push({ kind: "pay", amount })
  return gaps
}

export function undatedTransports(transports: TransportRow[]): TransportRow[] {
  return transports.filter((row) => !ymd(row.start))
}

function amountOf(value: number | null): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0
}

function cents(value: number): number {
  return Math.round(value * 100) / 100
}

/** Row by row, so paying too much on one never hides what is owed on another. */
function leftToPay(stays: StayRow[], transports: TransportRow[]): number {
  const owed = [
    ...stays.map((row) => amountOf(row.price) - amountOf(row.paid)),
    ...transports.map((row) => amountOf(row.cost) - amountOf(row.paid)),
  ]
  return cents(owed.reduce((sum, value) => sum + Math.max(0, value), 0))
}

export type CostSummary = {
  total: number
  left: number
  perPerson: number | null
  parts: { transport: number; stay: number; places: number }
}

/** Places have no Pago, so they count in the total and never as a debt. */
export function costSummary(args: {
  stays: StayRow[]
  transports: TransportRow[]
  places: Array<{ cost: number | null }>
  people: number | null
}): CostSummary {
  const stay = cents(args.stays.reduce((sum, row) => sum + amountOf(row.price), 0))
  const transport = cents(args.transports.reduce((sum, row) => sum + amountOf(row.cost), 0))
  const places = cents(args.places.reduce((sum, row) => sum + amountOf(row.cost), 0))
  const total = cents(stay + transport + places)
  return {
    total,
    left: leftToPay(args.stays, args.transports),
    perPerson: args.people && args.people > 0 ? cents(total / args.people) : null,
    parts: { transport, stay, places },
  }
}

export type Idea = {
  id: string
  source: "trip" | "wish"
  name: string
  start: string | null
  end: string | null
  flights: number | null
  stay: number | null
}

function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/** Trips without dates plus open wishes. `planned` are the trips that have dates. */
export function ideaList(undated: Trip[], wishes: Wish[], planned: Trip[]): Idea[] {
  const ideas: Idea[] = undated.map((trip) => ({
    id: trip.id,
    source: "trip",
    name: trip.title,
    start: null,
    end: null,
    flights: null,
    stay: null,
  }))
  const plannedIds = new Set(planned.map((trip) => normId(trip.id)))
  for (const wish of wishes) {
    if (wish.status === "Descartado") continue
    const linked = wish.tripIds.map(normId)
    if (linked.some((id) => plannedIds.has(id))) continue
    const same = ideas.find(
      (idea) =>
        (idea.source === "trip" && linked.includes(normId(idea.id))) ||
        nameKey(idea.name) === nameKey(wish.name),
    )
    if (same) {
      if (!same.start) {
        same.start = wish.start
        same.end = wish.end
      }
      same.flights ??= wish.flights
      same.stay ??= wish.stay
    } else {
      ideas.push({
        id: wish.id,
        source: "wish",
        name: wish.name,
        start: wish.start,
        end: wish.end,
        flights: wish.flights,
        stay: wish.stay,
      })
    }
  }
  return ideas.sort((a, b) => a.name.localeCompare(b.name, "pt"))
}
