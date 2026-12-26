import { timeLabel, ymd } from "../../../shared/dates.ts"
import type { TransportRow } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { dateValue, parseAmount, transportName, type RowDraft } from "../../../shared/tripDrafts.ts"
import type { TripPlace, TripRows } from "./model.ts"

function amount(text: string): number | null {
  const value = parseAmount(text)
  return typeof value === "number" ? value : null
}

/** The row a saved form will become, so the page shows it before Notion answers back. */
export function addDraft(rows: TripRows, id: string, entry: RowDraft, timeZone: string): TripRows {
  if (entry.kind === "transport") {
    const { draft } = entry
    const date = dateValue(draft.day, draft.time, draft.backDay, draft.backTime, timeZone)
    const row: TransportRow = {
      id,
      name: transportName(draft),
      kind: draft.kind,
      start: date?.start ?? null,
      end: date?.end ?? null,
      cost: amount(draft.cost),
      paid: amount(draft.paid),
    }
    return { ...rows, transports: withRow(rows.transports, row) }
  }
  if (entry.kind === "stay") {
    const { draft } = entry
    const row: StayRow = {
      id,
      name: draft.name.trim(),
      address: null,
      checkIn: ymd(draft.checkIn),
      checkOut: ymd(draft.checkOut),
      conditions: null,
      status: null,
      price: amount(draft.price),
      paid: amount(draft.paid),
    }
    return { ...rows, stays: withRow(rows.stays, row) }
  }
  const { draft } = entry
  const row: TripPlace = {
    id,
    name: draft.name.trim(),
    dateStart: dateValue(draft.day, draft.time, "", "", timeZone)?.start ?? null,
    dateEnd: null,
    status: draft.confirmed ? "Confirmado" : "Ideia",
    visited: false,
    cost: null,
    category: draft.category || null,
    transport: null,
    areaIds: [],
    lat: null,
    lon: null,
    address: null,
    image: null,
    cuisines: [],
  }
  return { ...rows, places: withRow(rows.places, row) }
}

function withRow<Row extends { id: string }, Source extends { rows: Row[]; total: number }>(
  source: Source,
  row: Row,
): Source {
  if (source.rows.some((entry) => entry.id === row.id)) return source
  // `total` stays as the query left it, so a source that never arrived still reads as unknown.
  return { ...source, rows: [...source.rows, row] }
}

export type Created = { id: string; tripId: string; entry: RowDraft }

/** Forgets the rows the live query has delivered. From then on only Notion decides if they exist. */
export function stillWaiting(created: Created[], rows: TripRows): Created[] {
  const live = new Set([...rows.stays.rows, ...rows.transports.rows, ...rows.places.rows].map((row) => row.id))
  return created.some((row) => live.has(row.id)) ? created.filter((row) => !live.has(row.id)) : created
}

/** Adds the rows made here that the live query has not delivered yet. */
export function mergeCreated(rows: TripRows, created: Created[], tripId: string, timeZone: string): TripRows {
  return created
    .filter((row) => row.tripId === tripId)
    .reduce((all, row) => addDraft(all, row.id, row.entry, timeZone), rows)
}

export type PlacePatch = { dateStart?: string | null; dateEnd?: string | null; visited?: boolean }

export function applyPatches(rows: TripPlace[], patches: ReadonlyMap<string, PlacePatch>): TripPlace[] {
  return rows.map((row) => {
    const patch = patches.get(row.id)
    return patch ? { ...row, ...patch } : row
  })
}

function sameMoment(a: string | null, b: string | null): boolean {
  return ymd(a) === ymd(b) && timeLabel(a) === timeLabel(b)
}

/** True when the live row already says what we wrote. Notion adds an offset to times. */
export function isLanded(row: TripPlace, patch: PlacePatch): boolean {
  if (patch.visited !== undefined && row.visited !== patch.visited) return false
  if (patch.dateStart !== undefined && !sameMoment(row.dateStart, patch.dateStart)) return false
  return true
}

/**
 * What was written here and the live query has not said yet, by row id.
 * `row` is set only for a row made here; without it, a row that is gone stays gone.
 */
export type Pending<Row> = ReadonlyMap<string, { patch: Partial<Row>; row: Row | null }>

export function hold<Row>(pending: Pending<Row>, id: string, patch: Partial<Row>, row?: Row): Pending<Row> {
  const before = pending.get(id)
  return new Map(pending).set(id, { patch: { ...before?.patch, ...patch }, row: row ?? before?.row ?? null })
}

export function release<Row>(pending: Pending<Row>, id: string): Pending<Row> {
  if (!pending.has(id)) return pending
  const next = new Map(pending)
  next.delete(id)
  return next
}

export function withPending<Row extends { id: string }>(rows: Row[], pending: Pending<Row>): Row[] {
  if (!pending.size) return rows
  const ids = new Set(rows.map((row) => row.id))
  return [
    ...rows.map((row) => ({ ...row, ...pending.get(row.id)?.patch })),
    ...[...pending]
      .filter(([id, entry]) => entry.row && !ids.has(id))
      .map(([, entry]) => ({ ...entry.row!, ...entry.patch })),
  ]
}

export function stillPending<Row extends { id: string }>(rows: Row[], pending: Pending<Row>): Pending<Row> {
  const landed = rows.filter((row) => {
    const patch = pending.get(row.id)?.patch
    return patch && Object.entries(patch).every(([key, value]) => String(row[key as keyof Row]) === String(value))
  })
  return landed.reduce((next, row) => release(next, row.id), pending)
}

/** Places deleted here, and the ones whose deletion was undone, until the live query says the same. */
export type Removed = ReadonlyMap<string, { row: TripPlace; back: boolean }>

export function applyRemoved(rows: TripPlace[], removed: Removed): TripPlace[] {
  if (!removed.size) return rows
  const live = new Set(rows.map((row) => row.id))
  return [
    ...rows.filter((row) => removed.get(row.id)?.back !== false),
    ...[...removed.values()].filter(({ row, back }) => back && !live.has(row.id)).map(({ row }) => row),
  ]
}
