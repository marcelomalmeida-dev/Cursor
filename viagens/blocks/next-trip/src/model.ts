import type { Expense } from "../../../shared/expenses.ts"
import type { PlaceCard } from "../../../shared/itinerary.ts"
import type { TransportRow, Trip, Wish } from "../../../shared/nextTrip.ts"
import type { MapPlace } from "../../../shared/placesMap.ts"
import type { SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { RowDraft, TripDraft, WishDraft } from "../../../shared/tripDrafts.ts"

export type TripPlace = PlaceCard & {
  lat: number | null
  lon: number | null
  address: string | null
  image: string | null
  cuisines: string[]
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
  /** Rows of Gastos linked to the open trip. */
  expenses: SourceState<Expense>
  wishes: SourceState<Wish>
  /** Names of the areas, by id. Empty until they arrive; nothing depends on them. */
  areas: ReadonlyMap<string, string>
  past: PastData
}

export type LinkedCost = { tripIds: string[]; amount: number | null }
export type LinkedExpense = Expense & { tripIds: string[] }
export type LinkedPlace = MapPlace & { tripIds: string[]; cost: number | null }

/** Every booking and place, read when the past trips are opened. */
export type PastData = {
  stays: SourceState<LinkedCost>
  transports: SourceState<LinkedCost>
  places: SourceState<LinkedPlace>
  expenses: SourceState<LinkedExpense>
}

export type View = "today" | "trip" | "wishlist" | "past"

/** What a plan starts from: a wish, an undated trip, both, or neither. */
export type PlanSource = { wishId: string | null; tripId: string | null }

export type WriteResult = { ok: true } | { ok: false; message: string }

export type OpenKind = "trip" | "stay" | "transport" | "place" | "wish"

export type Actions = {
  create: (entry: RowDraft) => Promise<WriteResult>
  move: (placeId: string, day: string | null) => void
  /** Puts back the date a place had, time included. */
  restore: (placeId: string, start: string | null, end: string | null) => void
  /** Archives the page in Notion: it leaves every view, and can still be brought back. */
  remove: (placeId: string) => Promise<WriteResult>
  unremove: (placeId: string) => Promise<WriteResult>
  visit: (placeId: string, visited: boolean) => void
  /** Reads the expenses of the trip again: they are not live. */
  readExpenses: () => void
  setPeople: (people: number) => Promise<WriteResult>
  open: (kind: OpenKind, id: string) => void
  /** Opens a route in Google Maps, after Notion asks. */
  directions: (url: string) => void
  /** Puts dates on a trip, creating it when there is none yet, and opens it. */
  plan: (draft: TripDraft, source: PlanSource) => Promise<WriteResult>
  addWish: (draft: WishDraft) => Promise<WriteResult>
  setWishStatus: (wishId: string, status: string) => void
}
