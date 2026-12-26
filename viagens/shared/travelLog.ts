import { coverList } from "./cover.ts"
import { inclusiveDays } from "./dates.ts"
import { tripSpending, type Expense, type PricedPlace } from "./expenses.ts"
import { normId } from "./ids.ts"
import type { Trip } from "./nextTrip.ts"

export type PastTrip = {
  trip: Trip
  /** Null when only one date was written down: it may not have been a one-day trip. */
  days: number | null
  /** Null when no price was recorded, which is not the same as free. */
  spent: number | null
  places: number
  visited: number
  /** Photos of its places, for a trip with no cover. */
  photos: string[]
}

export type TravelYear = { year: string; trips: PastTrip[]; spent: number | null }

type Linked = { tripIds: string[] }

function sum(values: Array<number | null>): number | null {
  const known = values.filter((value): value is number => value !== null)
  return known.length ? Math.round(known.reduce((total, value) => total + value, 0) * 100) / 100 : null
}

/** `past` comes newest first, and stays that way inside each year. */
export function travelLog(args: {
  past: Trip[]
  stays: Array<Linked & { amount: number | null }>
  transports: Array<Linked & { amount: number | null }>
  places: Array<Linked & PricedPlace & { visited: boolean; image: string | null }>
  expenses?: Array<Linked & Expense>
}): TravelYear[] {
  const years: TravelYear[] = []
  for (const trip of args.past) {
    const id = normId(trip.id)
    const mine = (row: Linked) => row.tripIds.some((entry) => normId(entry) === id)
    const places = args.places.filter(mine)
    const { transport, stay, food, other } = tripSpending({
      transports: args.transports.filter(mine).map((row) => row.amount),
      stays: args.stays.filter(mine).map((row) => row.amount),
      places,
      expenses: (args.expenses ?? []).filter(mine),
      over: true,
    })
    const row: PastTrip = {
      trip,
      days: trip.end ? inclusiveDays(trip.start, trip.end) : null,
      spent: sum([transport, stay, food, other]),
      places: places.length,
      visited: places.filter((place) => place.visited).length,
      photos: coverList(...places.map((place) => place.image)),
    }
    const year = trip.start?.slice(0, 4) ?? ""
    const group = years.find((entry) => entry.year === year)
    if (group) group.trips.push(row)
    else years.push({ year, trips: [row], spent: null })
  }
  for (const year of years) year.spent = sum(year.trips.map((row) => row.spent))
  return years
}

/** The places of one trip as just read, in the list of all of them. */
export function placesOfTrip<Row extends Linked & { id: string }>(
  all: Row[],
  tripId: string,
  own: Array<Omit<Row, "tripIds">>,
): Row[] {
  const before = new Map(all.map((row) => [row.id, row]))
  const read = own.map((row) => ({ ...row, tripIds: before.get(row.id as string)?.tripIds ?? [tripId] }) as Row)
  const ids = new Set(read.map((row) => row.id))
  return [...all.filter((row) => !ids.has(row.id) && !row.tripIds.includes(tripId)), ...read]
}

/** Every place with the cost it has now. `priced` has all those with one. */
export function withCosts<Row extends { id: string; cost: number | null }>(all: Row[], priced: Row[]): Row[] {
  const costs = new Map(priced.map((row) => [row.id, row]))
  const rows = all.map((row) => {
    const cost = costs.get(row.id)?.cost ?? null
    costs.delete(row.id)
    return cost === row.cost ? row : { ...row, cost }
  })
  return [...rows, ...costs.values()]
}
