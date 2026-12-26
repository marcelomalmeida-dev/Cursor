import { tripSpending, type Expense, type PricedPlace, type SpendGroup } from "./expenses.ts"
import { addDays, eachDay, ymd } from "./dates.ts"
import { normId } from "./ids.ts"
import { coversNight, type StayRow } from "./stay.ts"

export type Trip = {
  id: string
  title: string
  start: string | null
  end: string | null
  people: number | null
  lat: number | null
  lon: number | null
  cover: string | null
}

export type TransportRow = {
  id: string
  name: string
  kind: string | null
  start: string | null
  /** The same start on the Portuguese clock, for the way out of a return ticket. */
  homeStart?: string | null
  /** False when Notion sent a bare moment, so nothing says whose clock it was on. */
  zoned?: boolean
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
  people: number | null
  board: string | null
  notes: string | null
  tripIds: string[]
  cover: string | null
}

export type TripSplit = { upcoming: Trip[]; past: Trip[]; undated: Trip[] }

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

/** The choice that asks for the next trip, even inside the page of another one. */
export const NEXT = "next"

/** A click wins, then the page that holds the block, then the next trip. */
export function pickTrip(
  split: TripSplit,
  containingId: string | null,
  chosenId: string | null,
): Trip | null {
  if (chosenId === NEXT) return split.upcoming[0] ?? null
  const all = [...split.upcoming, ...split.past, ...split.undated]
  const find = (id: string | null) =>
    id ? all.find((trip) => normId(trip.id) === normId(id)) : undefined
  return find(chosenId) ?? find(containingId) ?? split.upcoming[0] ?? null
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

export type CostGroup = {
  id: SpendGroup
  total: number
  left: number
  /** Bookings with no price yet, so the total is not taken for the whole of it. */
  missing: Array<{ kind: "transport" | "stay"; id: string; name: string }>
}

export type CostSummary = {
  total: number
  perPerson: number | null
  groups: CostGroup[]
  /** Expenses with no type, left out of the total. */
  untyped: number
}

/** What the trip costs, by type. Places have no Pago, so they never count as a debt. */
export function costSummary(args: {
  stays: StayRow[]
  transports: TransportRow[]
  places: PricedPlace[]
  people: number | null
  /** Rows of Gastos linked to the trip. */
  expenses?: Expense[]
  over?: boolean
}): CostSummary {
  const spending = tripSpending({
    transports: args.transports.map((row) => row.cost),
    stays: args.stays.map((row) => row.price),
    places: args.places,
    expenses: args.expenses ?? [],
    over: args.over ?? false,
  })
  const groups: CostGroup[] = [
    {
      id: "transport",
      total: spending.transport ?? 0,
      left: leftToPay([], args.transports),
      missing: args.transports.filter((row) => row.cost === null).map(({ id, name }) => ({ kind: "transport", id, name })),
    },
    {
      id: "stay",
      total: spending.stay ?? 0,
      left: leftToPay(args.stays, []),
      missing: args.stays.filter((row) => row.price === null).map(({ id, name }) => ({ kind: "stay", id, name })),
    },
    { id: "food", total: spending.food ?? 0, left: 0, missing: [] },
    { id: "other", total: spending.other ?? 0, left: 0, missing: [] },
  ]
  const total = cents(groups.reduce((all, group) => all + group.total, 0))
  return { total, perPerson: args.people && args.people > 0 ? cents(total / args.people) : null, groups, untyped: spending.untyped }
}
