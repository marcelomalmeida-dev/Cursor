import { coverList } from "./cover.ts"
import { inclusiveDays } from "./dates.ts"
import { daySpending, type Expense, type PricedPlace } from "./expenses.ts"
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
  costs: Array<Linked & { amount: number | null }>
  places: Array<Linked & PricedPlace & { visited: boolean; image: string | null }>
  expenses?: Array<Linked & Expense>
}): TravelYear[] {
  const years: TravelYear[] = []
  for (const trip of args.past) {
    const id = normId(trip.id)
    const mine = (row: Linked) => row.tripIds.some((entry) => normId(entry) === id)
    const places = args.places.filter(mine)
    const { food, other } = daySpending(places, (args.expenses ?? []).filter(mine), true)
    const row: PastTrip = {
      trip,
      days: trip.end ? inclusiveDays(trip.start, trip.end) : null,
      spent: sum([...args.costs.filter(mine).map((cost) => cost.amount), food, other]),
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
