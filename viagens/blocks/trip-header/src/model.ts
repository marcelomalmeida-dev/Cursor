import { tripCosts, type CostTotals } from "../../../shared/costs.ts"
import { inclusiveDays } from "../../../shared/dates.ts"
import { placeCounts, type PlaceCounts } from "../../../shared/places.ts"
import { pickStay, type StayRow } from "../../../shared/stay.ts"
import { tripStatus, type TripStatus } from "../../../shared/tripStatus.ts"
import type { SourceState } from "../../../shared/signal.ts"

export type TripPage = {
  id: string
  title: string
  start: string | null
  end: string | null
  people: number | null
}

export type TransportRow = {
  id: string
  name: string
  cost: number | null
  paid: number | null
}

export type PlaceRow = {
  id: string
  name: string
  status: string | null
  visited: boolean
  cost: number | null
}

export type HeaderModel = {
  trip: TripPage
  status: TripStatus
  stay: StayRow | null
  stayEmpty: boolean
  places: PlaceCounts
  costs: CostTotals
}

export function buildHeader(args: {
  trip: TripPage
  stays: StayRow[]
  transports: TransportRow[]
  places: PlaceRow[]
  today: string
}): HeaderModel {
  const status = tripStatus(args.trip.start, args.trip.end, args.today)
  const days = inclusiveDays(args.trip.start, args.trip.end)
  return {
    trip: args.trip,
    status,
    stay: pickStay(args.stays, status.phase, args.today),
    stayEmpty: args.stays.length === 0,
    places: placeCounts(args.places),
    costs: tripCosts({
      stays: args.stays.map((stay) => ({ amount: stay.price, paid: stay.paid })),
      transports: args.transports.map((row) => ({ amount: row.cost, paid: row.paid })),
      places: args.places.map((place) => ({ cost: place.cost })),
      people: args.trip.people,
      days,
    }),
  }
}

export type HeaderData = {
  trip: SourceState<TripPage>
  stays: SourceState<StayRow>
  transports: SourceState<TransportRow>
  places: SourceState<PlaceRow>
}
