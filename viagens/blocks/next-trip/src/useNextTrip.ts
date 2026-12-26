import {
  NotionDataSource,
  type DataSourceQueryItem,
  type NotionDataSourceFilter,
} from "@notionhq/custom-blocks/data-sources"
import { openExternalUrl, openPage } from "@notionhq/custom-blocks/navigation"
import { createPage, type NotionPage } from "@notionhq/custom-blocks/pages"
import { useContainingPage } from "@notionhq/custom-blocks/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { hasTime, todayYmd } from "../../../shared/dates.ts"
import { dashedId, idFromUrl, normId } from "../../../shared/ids.ts"
import type { Expense } from "../../../shared/expenses.ts"
import { movePlaceDate } from "../../../shared/itinerary.ts"
import { pickTrip, splitTrips, type TransportRow, type Trip, type Wish } from "../../../shared/nextTrip.ts"
import { yearOf } from "../../../shared/placesMap.ts"
import {
  checkboxOf,
  coordsOf,
  dateRangeOf,
  imageOf,
  multiSelectOf,
  numberOf,
  pageCoverOf,
  pageIdOf,
  placeOf,
  relationOf,
  richTextOf,
  selectOf,
  titleOf,
} from "../../../shared/props.ts"
import { loadSource, QUERY_DEADLINE_MS, ROW_LIMIT, tripFilter } from "../../../shared/query.ts"
import { keepRows, spotOf } from "../../../shared/cover.ts"
import { emptySource, known, settle, type SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { placesOfTrip, withCosts } from "../../../shared/travelLog.ts"
import {
  parseAmount,
  placeProps,
  stayProps,
  transportProps,
  tripProps,
  wishProps,
  type RowDraft,
  type TripDraft,
} from "../../../shared/tripDrafts.ts"
import { HOME_ZONE, ownClock, placeZone, ticketDate, ticketStart } from "../../../shared/zones.ts"
import {
  applyPatches,
  applyRemoved,
  hold,
  isLanded,
  mergeCreated,
  release,
  stillPending,
  stillWaiting,
  withPending,
  type Created,
  type Pending,
  type PlacePatch,
  type Removed,
} from "./local.ts"
import { restoreRows, saveRows } from "./kept.ts"
import type {
  Actions,
  LinkedCost,
  LinkedExpense,
  LinkedPlace,
  NextTripData,
  OpenKind,
  PastData,
  TripPlace,
  TripRows,
  View,
  WriteResult,
} from "./model.ts"

/** After a confirmed write, how long the local value may stand in for the live one. */
const PATCH_LIFE_MS = 15_000
const WRITE_DEADLINE_MS = 20_000

restoreRows()

/** What was last read, to show at once. The live rows replace it when they arrive. */
function lastRead<T>(key: string): SourceState<T> {
  return known<T>(key) ?? emptySource<T>()
}

function lastRows(tripId: string | null): TripRows {
  return {
    stays: lastRead(`next:estadias:${tripId}`),
    transports: lastRead(`next:transportes:${tripId}`),
    places: lastRead(`next:locais:${tripId}`),
  }
}

function lastPast(): PastData {
  return {
    stays: lastRead("once:estadias"),
    transports: lastRead("once:transportes"),
    places: lastRead("once:locais"),
    expenses: lastRead("once:gastos"),
  }
}

const SOURCE_OF: Record<OpenKind, string> = {
  trip: "destinos",
  stay: "estadias",
  transport: "transportes",
  place: "locais",
  wish: "wishlist",
}

type Item = DataSourceQueryItem
type Notice = { text: string; bad: boolean } | null

/** A date range as printed on the booking: the clock it was saved with, wherever the reader is. */
function rangeOf(item: Item, key: string, zone?: string): { start: string | null; end: string | null } {
  const range = dateRangeOf(item.data, key)
  return { start: ownClock(range.start, range.timeZone, zone), end: ownClock(range.end, range.timeZone, zone) }
}

function toTrip(item: Item): Trip {
  const range = rangeOf(item, "data")
  const coords = coordsOf(item.data, "mapa")
  return {
    id: pageIdOf(item),
    title: titleOf(item.data, "destino"),
    start: range.start,
    end: range.end,
    people: numberOf(item.data, "pessoas"),
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
    cover: pageCoverOf(item.data),
  }
}

function toStay(item: Item, zone?: string): StayRow {
  const range = rangeOf(item, "estadia", zone)
  const coords = coordsOf(item.data, "morada")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "name"),
    address: placeOf(item.data, "morada"),
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
    checkIn: range.start,
    checkOut: range.end,
    conditions: selectOf(item.data, "condicoes"),
    status: selectOf(item.data, "estado"),
    price: numberOf(item.data, "precoTotal"),
    paid: numberOf(item.data, "pago"),
  }
}

function toTransport(item: Item, zone?: string): TransportRow {
  const range = rangeOf(item, "data", zone)
  const saved = dateRangeOf(item.data, "data")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "transporte"),
    kind: selectOf(item.data, "tipo"),
    start: range.start,
    homeStart: ownClock(saved.start, HOME_ZONE),
    zoned: saved.timeZone !== null || !saved.start?.endsWith("Z"),
    end: range.end,
    cost: numberOf(item.data, "custo"),
    paid: numberOf(item.data, "pago"),
  }
}

function toPlace(item: Item, zone?: string): TripPlace {
  const range = rangeOf(item, "data", zone)
  const coords = coordsOf(item.data, "morada")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "name"),
    dateStart: range.start,
    dateEnd: range.end,
    status: selectOf(item.data, "estado"),
    visited: checkboxOf(item.data, "visitado"),
    cost: numberOf(item.data, "custo"),
    category: selectOf(item.data, "categoria"),
    transport: null,
    areaIds: relationOf(item.data, "areas"),
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
    address: placeOf(item.data, "morada"),
    image: imageOf(item.data, "imagem"),
    cuisines: multiSelectOf(item.data, "cozinha"),
  }
}

function toWish(item: Item): Wish {
  const range = rangeOf(item, "data")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "destino"),
    status: selectOf(item.data, "estado"),
    start: range.start,
    end: range.end,
    flights: numberOf(item.data, "voos"),
    stay: numberOf(item.data, "estadia"),
    people: numberOf(item.data, "pessoas"),
    board: selectOf(item.data, "regime"),
    notes: richTextOf(item.data, "notas"),
    tripIds: relationOf(item.data, "destinoPlaneado"),
    cover: pageCoverOf(item.data),
  }
}

function toArea(item: Item): { id: string; name: string } {
  return { id: pageIdOf(item), name: titleOf(item.data, "area") }
}

function toCost(key: string): (item: Item) => LinkedCost {
  return (item) => ({ tripIds: relationOf(item.data, "destinos"), amount: numberOf(item.data, key) })
}

function toExpense(item: Item): LinkedExpense {
  return {
    tripIds: relationOf(item.data, "viagem"),
    amount: numberOf(item.data, "valor"),
    type: selectOf(item.data, "tipo"),
    category: selectOf(item.data, "categoria"),
  }
}

type Remember = (items: Item[]) => void

/** Keeps one source live. Past the deadline it says "no signal", and recovers if rows come later. */
function follow<T>(
  key: string,
  cacheKey: string,
  toRow: (item: Item) => T,
  remember: Remember,
  onState: (state: SourceState<T>) => void,
  filter?: NotionDataSourceFilter,
): () => void {
  let unsubscribe = () => {}
  const silent = () => onState(settle<T>(cacheKey, [], false, false, true))
  const deadline = window.setTimeout(silent, QUERY_DEADLINE_MS)
  try {
    unsubscribe = NotionDataSource.fromKey(key)
      .createQuery(filter ? { filter } : {})
      .subscribe({
        limit: ROW_LIMIT,
        onSnapshot: (snapshot) => {
          if (snapshot.status === "loading") return
          window.clearTimeout(deadline)
          remember(snapshot.items)
          onState(
            settle(
              cacheKey,
              snapshot.items.map(toRow),
              snapshot.hasMore,
              snapshot.hasMore,
              snapshot.status === "error",
            ),
          )
        },
      })
  } catch {
    window.clearTimeout(deadline)
    silent()
  }
  return () => {
    window.clearTimeout(deadline)
    unsubscribe()
  }
}

async function readOnce<T>(
  key: string,
  toRow: (item: Item) => T,
  remember: Remember,
  filter?: NotionDataSourceFilter,
  cacheKey = `once:${key}`,
  /** Gets the rows when all of them came. */
  onAll?: (items: Item[]) => void,
): Promise<SourceState<T>> {
  try {
    const loaded = await loadSource(NotionDataSource.fromKey(key), filter)
    remember(loaded.items)
    if (!loaded.failed && !loaded.capped) onAll?.(loaded.items)
    return settle(cacheKey, loaded.items.map(toRow), loaded.capped, loaded.hasMore, loaded.failed)
  } catch {
    return settle<T>(cacheKey, [], false, false, true)
  }
}

/** The address of a file in Notion lasts an hour. */
const FRESH_MS = 20 * 60_000

/** Going back and forth between views does not read every trip again each time. */
const AGAIN_MS = 60_000

const UNSURE = "O Notion não confirmou. Pode ter gravado na mesma: vê antes de repetir."

function withDeadline<T>(work: Promise<T>): Promise<T | null> {
  return Promise.race([
    work.catch(() => null),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), WRITE_DEADLINE_MS)),
  ])
}

async function update(page: NotionPage, properties: Parameters<NotionPage["updateByKey"]>[0]["properties"]): Promise<WriteResult> {
  const result = await withDeadline(page.updateByKey({ properties }))
  if (!result) return { ok: false, message: UNSURE }
  if (result.status === "error") return { ok: false, message: result.error.message || "Não foi possível gravar." }
  return { ok: true }
}

async function setArchived(page: NotionPage, archived: boolean): Promise<WriteResult> {
  const result = await withDeadline(archived ? page.archive() : page.unarchive())
  if (!result) return { ok: false, message: UNSURE }
  if (result.status === "error") return { ok: false, message: result.error.message || (archived ? "Não foi possível arquivar." : "Não foi possível anular.") }
  return { ok: true }
}

/** Creates one row. An error may still have saved it, so the message says so and nothing retries. */
async function insert(args: Parameters<typeof createPage>[0]): Promise<{ page: NotionPage } | { message: string }> {
  const result = await withDeadline(createPage(args))
  if (!result) return { message: UNSURE }
  if (result.status === "error") return { message: `${result.error.message || "Erro ao gravar."} ${UNSURE}` }
  return { page: result.page }
}

/** The trip page that holds the block. Null until it is known, so the next trip does not wait for the answer. */
function useContainingId(): string | null {
  const containing = useContainingPage()
  const [id, setId] = useState<string | null>(null)
  const page = containing.status === "success" && containing.type === "page" ? containing.page : null

  useEffect(() => {
    if (!page) return
    let stop = false
    void page
      .get()
      .then((result) => (result.status === "success" ? idFromUrl(result.data.url) : null))
      .catch(() => null)
      .then((found) => {
        if (!stop) setId((prev) => found ?? prev)
      })
    return () => {
      stop = true
    }
  }, [page])

  return id
}

export function useNextTrip(): {
  data: NextTripData
  view: View
  setView: (view: View) => void
  chosenId: string | null
  choose: (id: string) => void
  actions: Actions
  notice: Notice
} {
  const containingId = useContainingId()
  const [trips, setTrips] = useState<SourceState<Trip>>(() => lastRead("next:destinos"))
  const [live, setLive] = useState<{ tripId: string; rows: TripRows } | null>(null)
  const [wishes, setWishes] = useState<SourceState<Wish>>(
    () => known("next:wishlist") ?? lastRead("once:wishlist"),
  )
  const [areas, setAreas] = useState<ReadonlyMap<string, string>>(new Map())
  const [expenses, setExpenses] = useState<{ tripId: string; state: SourceState<Expense> } | null>(null)
  const [past, setPast] = useState<PastData>(lastPast)
  const [view, setView] = useState<View>("trip")
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [created, setCreated] = useState<Created[]>([])
  const [patches, setPatches] = useState<ReadonlyMap<string, PlacePatch>>(new Map())
  const [removed, setRemoved] = useState<Removed>(new Map())
  const [tripWrites, setTripWrites] = useState<Pending<Trip>>(new Map())
  const [wishWrites, setWishWrites] = useState<Pending<Wish>>(new Map())
  const [notice, setNotice] = useState<Notice>(null)
  const pages = useRef(new Map<string, NotionPage>())
  const writes = useRef(new Map<string, number>())

  const remember = useCallback<Remember>((items) => {
    for (const item of items) pages.current.set(pageIdOf(item), item.page)
  }, [])

  /** The page behind a row. One kept from the last visit has only its id, which is enough to write to it. */
  const pageOf = useCallback(
    (source: string, id: string): NotionPage =>
      pages.current.get(id) ?? NotionDataSource.fromKey(source).page(dashedId(id)),
    [],
  )

  useEffect(saveRows, [trips, live, past, wishes, expenses])

  useEffect(() => follow("destinos", "next:destinos", toTrip, remember, setTrips), [remember])

  const tripRows = useMemo(() => withPending(trips.rows, tripWrites), [trips.rows, tripWrites])
  const wishRows = useMemo(() => withPending(wishes.rows, wishWrites), [wishes.rows, wishWrites])
  const settled = trips.status !== "loading"
  const trip = settled ? pickTrip(splitTrips(tripRows, todayYmd()), containingId, chosenId) : null
  const tripId = trip?.id ?? null

  // Read when rows arrive. The queries stay open when only the trip row changes.
  const tripZone = useRef(HOME_ZONE)
  tripZone.current = placeZone(spotOf(trip))

  /** The past trips see the changes made in this one without reading every place again. */
  const shareLive = useCallback((id: string, state: SourceState<TripPlace>) => {
    if (state.status !== "ready" || state.hasMore) return
    setPast((prev) => {
      if (!known("once:locais")) return prev
      const rows = placesOfTrip(prev.places.rows, id, state.rows.map(unlinked))
      return { ...prev, places: settle("once:locais", rows, false, prev.places.hasMore, false) }
    })
  }, [])

  // Only the open view stays live. The trip keeps its last rows while another view is open.
  const inTrip = view === "trip" || view === "today"
  useEffect(() => {
    if (!tripId || !inTrip) return
    setLive((prev) => (prev?.tripId === tripId ? prev : { tripId, rows: lastRows(tripId) }))
    const filter = tripFilter(dashedId(tripId))
    const put = <K extends keyof TripRows>(key: K) => (state: TripRows[K]) =>
      setLive((prev) =>
        prev?.tripId === tripId ? { tripId, rows: { ...prev.rows, [key]: state } } : prev,
      )
    let placesKept: TripPlace[] = []
    let placesRead = 0
    const stops = [
      follow("estadias", `next:estadias:${tripId}`, (item) => toStay(item, tripZone.current), remember, put("stays"), filter),
      follow("transportes", `next:transportes:${tripId}`, (item) => toTransport(item, tripZone.current), remember, put("transports"), filter),
      follow("locais", `next:locais:${tripId}`, (item) => toPlace(item, tripZone.current), remember, (state) => {
        // Every change to one place reads them all again. The cards of the others stay as they are.
        // The photos need a fresh address now and then, since Notion lets the old one expire.
        const stale = Date.now() - placesRead > FRESH_MS
        if (stale) placesRead = Date.now()
        const rows = stale ? state.rows : keepRows(placesKept, state.rows)
        placesKept = rows
        put("places")({ ...state, rows })
        shareLive(tripId, { ...state, rows })
        setExtrasDue(true)
      }, filter),
    ]
    return () => stops.forEach((stop) => stop())
  }, [tripId, inTrip, remember, shareLive])

  const openTrips = useRef(tripRows)
  openTrips.current = tripRows
  /**
   * Reads the bookings, places and expenses of every trip: the totals of the past ones, and any trip opened next.
   * Notion signs the photos of these rows ten at a time, in one line for the whole block, and hands the rows over
   * only after that. A trip opened meanwhile waits for its own, so this runs once and `readPast` does the rest.
   */
  const allRead = useRef(0)
  const readAll = useCallback(() => {
    allRead.current = Date.now()
    const put = <K extends keyof PastData>(key: K) => (state: PastData[K]) => setPast((prev) => ({ ...prev, [key]: state }))
    const share = (key: string, toRow: (item: Item, zone?: string) => unknown) => (items: Item[]) => {
      for (const entry of openTrips.current) {
        // The open trip is live, and may be ahead of this.
        if (entry.id === openTripId.current) continue
        const zone = placeZone(spotOf(entry))
        const own = items.filter((item) => relationOf(item.data, "destinos").includes(entry.id))
        settle(`next:${key}:${entry.id}`, own.map((item) => toRow(item, zone)), false, false, false)
      }
    }
    return Promise.all([
      readOnce("estadias", toCost("precoTotal"), remember, undefined, undefined, share("estadias", toStay)).then(put("stays")),
      readOnce("transportes", toCost("custo"), remember, undefined, undefined, share("transportes", toTransport)).then(put("transports")),
      readOnce("locais", toLinkedPlace, remember, undefined, undefined, share("locais", toPlace)).then(put("places")),
      readOnce("gastos", toExpense, remember, { key: "viagem", relation: { isNotEmpty: true } }).then(put("expenses")),
    ])
  }, [remember])

  /** What the past trips need, without the photos: of the places, only those with a price. */
  const readPast = useCallback(() => {
    allRead.current = Date.now()
    const put = <K extends keyof PastData>(key: K) => (state: PastData[K]) => setPast((prev) => ({ ...prev, [key]: state }))
    void readOnce("estadias", toCost("precoTotal"), remember).then(put("stays"))
    void readOnce("transportes", toCost("custo"), remember).then(put("transports"))
    void readOnce("gastos", toExpense, remember, { key: "viagem", relation: { isNotEmpty: true } }).then(put("expenses"))
    const priced: NotionDataSourceFilter = { key: "custo", number: { isNotEmpty: true } }
    void readOnce("locais", toLinkedPlace, remember, priced, "once:custos").then((state) => {
      if (state.status !== "ready" || state.hasMore) return
      setPast((prev) => {
        const rows = withCosts(prev.places.rows, state.rows)
        return { ...prev, places: settle("once:locais", rows, false, prev.places.hasMore, false) }
      })
    })
  }, [remember])

  // Names, links and the other trips wait until this one has arrived.
  const [extrasDue, setExtrasDue] = useState(false)
  if (settled && !tripId && !extrasDue) setExtrasDue(true)
  useEffect(() => {
    if (!extrasDue) return
    void Promise.all([
      readOnce("wishlist", toWish, remember).then((state) =>
        setWishes((prev) => (prev.status === "loading" ? state : prev)),
      ),
      readOnce("areas", toArea, remember).then((state) =>
        setAreas(new Map(state.rows.map((area) => [area.id, area.name]))),
      ),
    ]).then(() => {
      if (!known("once:locais") && !allRead.current) void readAll()
    })
  }, [extrasDue, remember, readAll])

  // Read each time the costs of the trip open, not kept live: the trip already has four live queries.
  const openTripId = useRef(tripId)
  openTripId.current = tripId
  const readExpenses = useCallback(() => {
    const id = openTripId.current
    if (!id) return
    const filter: NotionDataSourceFilter = {
      key: "viagem",
      relation: { contains: dashedId(id) },
    }
    const last = known<Expense>(`once:gastos:${id}`)
    if (last) setExpenses((prev) => (prev?.tripId === id ? prev : { tripId: id, state: last }))
    void readOnce("gastos", toExpense, remember, filter, `once:gastos:${id}`).then((state) => {
      if (openTripId.current === id) setExpenses({ tripId: id, state })
    })
  }, [remember])

  useEffect(() => {
    if (view !== "wishlist") return
    return follow("wishlist", "next:wishlist", toWish, remember, setWishes)
  }, [view, remember])

  // Read again on a later visit. The rows of the last one stay on screen meanwhile.
  useEffect(() => {
    if (view !== "past" || Date.now() - allRead.current < AGAIN_MS) return
    if (known("once:locais")) readPast()
    else void readAll()
  }, [view, readAll, readPast])

  // These also run when a write is added: the live query may have had the row first, and a row
  // kept here after that would come back once it is deleted in Notion.
  useEffect(() => setTripWrites((prev) => stillPending(trips.rows, prev)), [trips.rows, tripWrites])
  useEffect(() => {
    if (view === "wishlist") setWishWrites((prev) => stillPending(wishes.rows, prev))
  }, [wishes.rows, wishWrites, view])

  // The live rows take over from local ones as soon as they catch up.
  useEffect(() => {
    if (live) setCreated((prev) => stillWaiting(prev, live.rows))
  }, [live, created])
  useEffect(() => {
    if (!live) return
    setPatches((prev) => {
      const landed = live.rows.places.rows.filter((row) => prev.has(row.id) && isLanded(row, prev.get(row.id)!))
      if (!landed.length) return prev
      const next = new Map(prev)
      for (const row of landed) next.delete(row.id)
      return next
    })
  }, [live])

  const rows = useMemo<TripRows>(() => {
    if (!tripId) return lastRows(null)
    const read = live?.tripId === tripId ? live.rows : lastRows(tripId)
    const merged = mergeCreated(read, created, tripId, HOME_ZONE)
    const transports = trip
      ? merged.transports.rows.map((row) => ({ ...row, start: ticketStart(row, trip) }))
      : merged.transports.rows
    return {
      ...merged,
      transports: { ...merged.transports, rows: transports },
      places: { ...merged.places, rows: applyRemoved(applyPatches(merged.places.rows, patches), removed) },
    }
  }, [live, tripId, trip, created, patches, removed])

  // The trip itself says where it is; without a map, its first place that has one.
  const spot = spotOf(trip) ?? spotOf(rows.places.rows.find((place) => spotOf(place)))
  const zone = placeZone(spot)

  const patchPlace = useCallback(
    async (id: string, patch: PlacePatch, properties: Parameters<typeof update>[1]) => {
      const write = (writes.current.get(id) ?? 0) + 1
      writes.current.set(id, write)
      const isLatest = () => writes.current.get(id) === write
      const clear = () =>
        setPatches((prev) => {
          if (!isLatest() || !prev.has(id)) return prev
          const next = new Map(prev)
          next.delete(id)
          return next
        })
      setNotice(null)
      setPatches((prev) => new Map(prev).set(id, { ...prev.get(id), ...patch }))
      const result = await update(pageOf("locais", id), properties)
      if (result.ok) window.setTimeout(clear, PATCH_LIFE_MS)
      else {
        clear()
        setNotice({ text: result.message, bad: true })
      }
    },
    [pageOf],
  )

  /** Shows a confirmed change until the live query has it, or for a while if it never does. */
  const holdTrip = useCallback((id: string, patch: Partial<Trip>) => {
    setTripWrites((prev) => hold(prev, id, patch))
    window.setTimeout(() => setTripWrites((prev) => (prev.get(id)?.row ? prev : release(prev, id))), PATCH_LIFE_MS)
  }, [])

  /** The Wishlist is only live while it is open, so a confirmed change also goes into its rows. */
  const holdWish = useCallback((id: string, patch: Partial<Wish>) => {
    setWishWrites((prev) => hold(prev, id, patch))
    setWishes((prev) => ({ ...prev, rows: prev.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) }))
    window.setTimeout(() => setWishWrites((prev) => (prev.get(id)?.row ? prev : release(prev, id))), PATCH_LIFE_MS)
  }, [])

  const dateTo = useCallback(
    (id: string, date: { start: string; end: string | null } | null) =>
      void patchPlace(
        id,
        { dateStart: date?.start ?? null, dateEnd: date?.end ?? null },
        { data: { type: "date", date: date && hasTime(date.start) ? { ...date, timeZone: zone } : date } },
      ),
    [patchPlace, zone],
  )

  const actions = useMemo<Actions>(
    () => ({
      readExpenses,
      create: async (entry) => {
        if (!trip || !tripId) return { ok: false, message: "A viagem ainda não carregou." }
        setNotice(null)
        const saved = await insert(createArgs(entry, dashedId(tripId), trip, zone))
        if ("message" in saved) return { ok: false, message: saved.message }
        const id = rememberNew(pages.current, saved.page)
        setCreated((prev) => [...prev, { id, tripId, entry }])
        setNotice({ text: "Guardado no Notion.", bad: false })
        return { ok: true }
      },
      plan: async (draft, source) => {
        setNotice(null)
        const wish = wishRows.find((row) => row.id === source.wishId)
        const known = tripRows.find((row) => row.id === source.tripId)
        let id: string
        if (known) {
          const { destino, ...rest } = tripProps(draft, HOME_ZONE)
          // The form starts with the name of the wish. Only a name typed over it renames the trip.
          const renamed = draft.name.trim() !== (wish?.name ?? known.title)
          const result = await update(pageOf("destinos", known.id), renamed ? { destino, ...rest } : rest)
          if (!result.ok) return result
          id = known.id
          const { title, ...dates } = draftTrip(draft)
          if (dates.people === null) dates.people = known.people
          holdTrip(id, renamed ? { title, ...dates } : dates)
        } else {
          const saved = await insert({
            parent: NotionDataSource.fromKey("destinos"),
            properties: tripProps(draft, HOME_ZONE),
          })
          if ("message" in saved) return { ok: false, message: saved.message }
          id = rememberNew(pages.current, saved.page)
          setTripWrites((prev) => hold(prev, id, {}, { id, lat: null, lon: null, cover: null, ...draftTrip(draft) }))
        }
        // From here the trip exists. A failed link must not read as a failed trip, or it is made twice.
        let linked = true
        if (wish && !wish.tripIds.includes(id)) {
          const result = await update(pageOf("wishlist", wish.id), {
            destinoPlaneado: { type: "relation", relation: [{ id: dashedId(id) }] },
          })
          linked = result.ok
          if (linked) holdWish(wish.id, { tripIds: [id] })
        }
        setChosenId(id)
        setView("trip")
        setNotice(
          linked
            ? { text: "Viagem marcada.", bad: false }
            : { text: "Viagem marcada, mas sem ligação à Wishlist. Liga-a em Destino Planeado, no Notion.", bad: true },
        )
        return { ok: true }
      },
      addWish: async (draft) => {
        setNotice(null)
        const saved = await insert({
          parent: NotionDataSource.fromKey("wishlist"),
          properties: wishProps(draft, HOME_ZONE),
        })
        if ("message" in saved) return { ok: false, message: saved.message }
        const id = rememberNew(pages.current, saved.page)
        const { title, ...dates } = draftTrip(draft)
        const row: Wish = {
          ...dates,
          id,
          name: title,
          status: "Ideia",
          flights: amountOf(draft.flights),
          stay: amountOf(draft.stay),
          board: null,
          notes: draft.notes.trim() || null,
          tripIds: [],
          cover: null,
        }
        setWishWrites((prev) => hold(prev, id, {}, row))
        setNotice({ text: "Guardado no Notion.", bad: false })
        return { ok: true }
      },
      setWishStatus: (id, status) => {
        setNotice({ text: "A guardar…", bad: false })
        void update(pageOf("wishlist", id), { estado: { type: "select", select: { name: status } } }).then((result) => {
          if (result.ok) {
            holdWish(id, { status })
            setNotice({ text: `Estado mudado para ${status}.`, bad: false })
          } else setNotice({ text: result.message, bad: true })
        })
      },
      move: (id, day) => {
        const place = rows.places.rows.find((row) => row.id === id)
        if (place) dateTo(id, movePlaceDate(place.dateStart, place.dateEnd, day))
      },
      restore: (id, start, end) => dateTo(id, start ? { start, end } : null),
      remove: async (id) => {
        const row = rows.places.rows.find((place) => place.id === id)
        if (!row) return { ok: false, message: "Não encontrei essa linha. Recarrega a página." }
        setRemoved((prev) => new Map(prev).set(id, { row, back: false }))
        const result = await setArchived(pageOf("locais", id), true)
        if (!result.ok) setRemoved((prev) => without(prev, id))
        return result
      },
      unremove: async (id) => {
        const result = await setArchived(pageOf("locais", id), false)
        if (result.ok) {
          setRemoved((prev) => {
            const entry = prev.get(id)
            return entry ? new Map(prev).set(id, { ...entry, back: true }) : prev
          })
          window.setTimeout(() => setRemoved((prev) => (prev.get(id)?.back ? without(prev, id) : prev)), PATCH_LIFE_MS)
        }
        return result
      },
      visit: (id, visited) =>
        void patchPlace(id, { visited }, { visitado: { type: "checkbox", checkbox: visited } }),
      setPeople: async (count) => {
        if (!tripId) return { ok: false, message: "A viagem ainda não carregou." }
        const result = await update(pageOf("destinos", tripId), { pessoas: { type: "number", number: count } })
        if (result.ok) holdTrip(tripId, { people: count })
        return result
      },
      open: (kind, id) => {
        void openPage(pageOf(SOURCE_OF[kind], id), { mode: "side_peek" })
          .catch(() => ({ status: "error" as const }))
          .then((result) => {
            if (result.status !== "success") setNotice({ text: "Não foi possível abrir a página.", bad: true })
          })
      },
      directions: (url) => {
        void openExternalUrl(url)
          .catch(() => ({ status: "error" as const }))
          .then((result) => {
            if (result.status === "error") setNotice({ text: "O Google Maps não abriu.", bad: true })
          })
      },
    }),
    [trip, tripId, zone, rows, tripRows, wishRows, pageOf, patchPlace, dateTo, holdTrip, holdWish],
  )

  const pastData = useMemo<PastData>(() => {
    const byId = new Map(tripRows.map((trip) => [trip.id, trip]))
    return { ...past, places: { ...past.places, rows: past.places.rows.map((place) => labelled(place, byId)) } }
  }, [past, tripRows])

  return {
    data: {
      trips: settled ? { ...trips, rows: tripRows } : emptySource(),
      containingId,
      rows,
      expenses: expenses && expenses.tripId === tripId ? expenses.state : emptySource<Expense>(),
      wishes: { ...wishes, rows: wishRows },
      areas,
      past: pastData,
    },
    view,
    setView,
    chosenId,
    choose: setChosenId,
    actions,
    notice,
  }
}

function without(removed: Removed, id: string): Removed {
  const next = new Map(removed)
  next.delete(id)
  return next
}

/** The id as Notion gave it. */
function rawId(page: NotionPage | undefined): string | null {
  const target = page?.target
  return target && "pageId" in target ? target.pageId : null
}

/** Keeps the page of a row made here, so it can be opened and changed before the live query has it. */
function rememberNew(pages: Map<string, NotionPage>, page: NotionPage): string {
  const id = normId(rawId(page) ?? "")
  pages.set(id, page)
  return id
}

function amountOf(text: string): number | null {
  const value = parseAmount(text)
  return typeof value === "number" ? value : null
}

function draftTrip(draft: TripDraft): Pick<Trip, "title" | "start" | "end" | "people"> {
  return {
    title: draft.name.trim(),
    start: draft.start || null,
    end: draft.end || null,
    people: amountOf(draft.people),
  }
}

function createArgs(entry: RowDraft, tripPage: string, trip: Trip, zone: string): Parameters<typeof createPage>[0] {
  if (entry.kind === "transport") {
    return {
      parent: NotionDataSource.fromKey("transportes"),
      properties: transportProps(entry.draft, tripPage, ticketDate(entry.draft, trip, zone)),
    }
  }
  if (entry.kind === "stay") {
    return { parent: NotionDataSource.fromKey("estadias"), properties: stayProps(entry.draft, tripPage, zone) }
  }
  return { parent: NotionDataSource.fromKey("locais"), properties: placeProps(entry.draft, tripPage, zone) }
}

function toLinkedPlace(item: Item): LinkedPlace {
  return { ...unlinked(toPlace(item)), tripIds: relationOf(item.data, "destinos") }
}

function unlinked(place: TripPlace): Omit<LinkedPlace, "tripIds"> {
  return {
    id: place.id,
    name: place.name,
    trip: "",
    year: "",
    date: place.dateStart?.slice(0, 10) ?? null,
    category: place.category,
    visited: place.visited,
    lat: place.lat,
    lon: place.lon,
    address: place.address,
    image: place.image,
    cost: place.cost,
  }
}

/** Adds what only the trip knows: its name, and its year when the place has no date. */
function labelled(place: LinkedPlace, trips: ReadonlyMap<string, Trip>): LinkedPlace {
  const trip = trips.get(place.tripIds[0] ?? "")
  return { ...place, trip: trip?.title ?? "", year: yearOf(place.date, trip?.start ?? null) }
}
