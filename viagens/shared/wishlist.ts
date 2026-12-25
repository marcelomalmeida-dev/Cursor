import { coverList, spotOf, type Spot } from "./cover.ts"
import { inclusiveDays, ymd } from "./dates.ts"
import { normId } from "./ids.ts"
import type { Trip, Wish } from "./nextTrip.ts"

/** One way a trip could go. An undated trip with no wish behind it is an option too. */
export type Option = {
  id: string
  wishId: string | null
  /** The undated trip this would become, so planning it does not create a second one. */
  tripId: string | null
  name: string
  status: string | null
  start: string | null
  end: string | null
  nights: number | null
  expired: boolean
  people: number | null
  flights: number | null
  stay: number | null
  /** Flights plus stay, only when both are known: half a price is not a total. */
  total: number | null
  perPersonNight: number | null
  board: string | null
  notes: string | null
  /** Photos to try, best first: its own, then the one of its trip. */
  covers: string[]
  spot: Spot | null
}

export type WishBoard = {
  open: Option[]
  planned: Array<{ option: Option; trip: Trip }>
  discarded: Option[]
}

export const WISH_STATES = ["Ideia", "Em Análise", "Reservado", "Descartado"] as const

function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function toOption(wish: Wish, trip: Trip | undefined, tripId: string | null, today: string): Option {
  const days = wish.end ? inclusiveDays(wish.start, wish.end) : null
  const nights = days && days > 1 ? days - 1 : null
  const total = wish.flights !== null && wish.stay !== null ? wish.flights + wish.stay : null
  const last = ymd(wish.end) ?? ymd(wish.start)
  return {
    id: wish.id,
    wishId: wish.id,
    tripId,
    name: wish.name,
    status: wish.status,
    start: wish.start,
    end: wish.end,
    nights,
    expired: last !== null && last < today,
    people: wish.people,
    flights: wish.flights,
    stay: wish.stay,
    total,
    perPersonNight: total !== null && nights && wish.people ? total / wish.people / nights : null,
    board: wish.board,
    notes: wish.notes,
    covers: coverList(wish.cover, trip?.cover),
    spot: spotOf(trip),
  }
}

function fromTrip(trip: Trip): Option {
  return {
    id: trip.id,
    wishId: null,
    tripId: trip.id,
    name: trip.title,
    status: null,
    start: null,
    end: null,
    nights: null,
    expired: false,
    people: trip.people,
    flights: null,
    stay: null,
    total: null,
    perPersonNight: null,
    board: null,
    notes: null,
    covers: coverList(trip.cover),
    spot: spotOf(trip),
  }
}

/** Dates that have gone by come last: they need new ones before they can be compared. */
function byDateThenName(a: Option, b: Option): number {
  return Number(a.expired) - Number(b.expired) || (a.start ?? "9999").localeCompare(b.start ?? "9999") || a.name.localeCompare(b.name, "pt")
}

/** `planned` are the trips that have dates, past ones included. */
export function wishBoard(args: { undated: Trip[]; wishes: Wish[]; planned: Trip[]; today: string }): WishBoard {
  const { undated, wishes, planned, today } = args
  const board: WishBoard = { open: [], planned: [], discarded: [] }
  const covered = new Set<string>()
  for (const wish of wishes) {
    const linked = wish.tripIds.map(normId)
    const trip = planned.find((entry) => linked.includes(normId(entry.id)))
    const draft = undated.find(
      (entry) => linked.includes(normId(entry.id)) || nameKey(entry.title) === nameKey(wish.name),
    )
    const option = toOption(wish, trip ?? draft, draft?.id ?? null, today)
    if (wish.status === "Descartado") board.discarded.push(option)
    else if (trip) board.planned.push({ option, trip })
    else {
      board.open.push(option)
      if (draft) covered.add(draft.id)
    }
  }
  board.open.push(...undated.filter((trip) => !covered.has(trip.id)).map(fromTrip))
  board.open.sort(byDateThenName)
  board.discarded.sort(byDateThenName)
  return board
}
