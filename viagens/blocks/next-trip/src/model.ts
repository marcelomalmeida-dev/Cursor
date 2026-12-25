import type { PlaceCard } from "../../../shared/itinerary.ts"
import type { TransportRow, Trip, Wish } from "../../../shared/nextTrip.ts"
import type { MapPlace } from "../../../shared/placesMap.ts"
import type { SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { Draft } from "../../../shared/tripDrafts.ts"

export type TripPlace = PlaceCard & {
  lat: number | null
  lon: number | null
  address: string | null
}

export type TripRows = {
  stays: SourceState<StayRow>
  transports: SourceState<TransportRow>
  places: SourceState<TripPlace>
}

export type NextTripData = {
  trips: SourceState<Trip>
  /** The page that holds the block, when it is a trip. */
  containingId: string | null
  rows: TripRows
  wishes: SourceState<Wish>
  allPlaces: SourceState<MapPlace>
}

export type WriteResult = { ok: true } | { ok: false; message: string }

export type OpenKind = "trip" | "stay" | "transport" | "place" | "wish"

export type Actions = {
  create: (entry: Draft) => Promise<WriteResult>
  move: (placeId: string, day: string | null) => void
  visit: (placeId: string, visited: boolean) => void
  setPeople: (people: number) => Promise<WriteResult>
  open: (kind: OpenKind, id: string) => void
  /** Reads every place, once, for the map of all trips. */
  loadAllPlaces: () => void
}
