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
import { idFromUrl, normId } from "../../../shared/ids.ts"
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
import { emptySource, settle, type SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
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

/** How long to wait for the page that holds the block before opening on the next trip. */
const CONTAINING_DEADLINE_MS = 3000
/** After a confirmed write, how long the local value may stand in for the live one. */
const PATCH_LIFE_MS = 15_000
const WRITE_DEADLINE_MS = 20_000

const LOADING_ROWS: TripRows = { stays: emptySource(), transports: emptySource(), places: emptySource() }

const LOADING_PAST: PastData = {
  stays: emptySource(),
  transports: emptySource(),
  places: emptySource(),
  expenses: emptySource(),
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
): Promise<SourceState<T>> {
  try {
    const loaded = await loadSource(NotionDataSource.fromKey(key), filter)
    remember(loaded.items)
    return settle(cacheKey, loaded.items.map(toRow), loaded.capped, loaded.hasMore, loaded.failed)
  } catch {
    return settle<T>(cacheKey, [], false, false, true)
  }
}

/** The address of a file in Notion lasts an hour. */
const FRESH_MS = 20 * 60_000

const UNSURE = "O Notion não confirmou. Pode ter gravado na mesma: vê antes de repetir."

function withDeadline<T>(work: Promise<T>): Promise<T | null> {
  return Promise.race([
    work.catch(() => null),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), WRITE_DEADLINE_MS)),
  ])
}

async function update(page: NotionPage | undefined, properties: Parameters<NotionPage["updateByKey"]>[0]["properties"]): Promise<WriteResult> {
  if (!page) return { ok: false, message: "Não encontrei essa linha. Recarrega a página." }
  const result = await withDeadline(page.updateByKey({ properties }))
  if (!result) return { ok: false, message: UNSURE }
  if (result.status === "error") return { ok: false, message: result.error.message || "Não foi possível gravar." }
  return { ok: true }
}

async function setArchived(page: NotionPage | undefined, archived: boolean): Promise<WriteResult> {
  if (!page) return { ok: false, message: "Não encontrei essa linha. Recarrega a página." }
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

/** The trip page that holds the block, or null. Undefined while it is not known. */
function useContainingId(): string | null | undefined {
  const containing = useContainingPage()
  const [id, setId] = useState<string | null | undefined>(undefined)
  const page = containing.status === "success" && containing.type === "page" ? containing.page : null
  const none = !page && containing.status !== "loading"

  useEffect(() => {
    const deadline = window.setTimeout(() => setId((prev) => prev ?? null), CONTAINING_DEADLINE_MS)
    return () => window.clearTimeout(deadline)
  }, [])

  useEffect(() => {
    if (none) setId((prev) => prev ?? null)
    if (!page) return
    let stop = false
    // The deadline above only stops the wait. A late answer still opens the right trip.
    void page
      .get()
      .then((result) => (result.status === "success" ? idFromUrl(result.data.url) : null))
      .catch(() => null)
      .then((found) => {
        if (!stop) setId((prev) => found ?? prev ?? null)
      })
    return () => {
      stop = true
    }
  }, [page, none])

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
  const [trips, setTrips] = useState<SourceState<Trip>>(emptySource)
  const [live, setLive] = useState<{ tripId: string; rows: TripRows } | null>(null)
  const [wishes, setWishes] = useState<SourceState<Wish>>(emptySource)
  const [areas, setAreas] = useState<ReadonlyMap<string, string>>(new Map())
  const [expenses, setExpenses] = useState<{ tripId: string; state: SourceState<Expense> } | null>(null)
  const [past, setPast] = useState<PastData>(LOADING_PAST)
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

  useEffect(() => follow("destinos", "next:destinos", toTrip, remember, setTrips), [remember])

  const tripRows = useMemo(() => withPending(trips.rows, tripWrites), [trips.rows, tripWrites])
  const wishRows = useMemo(() => withPending(wishes.rows, wishWrites), [wishes.rows, wishWrites])
  const settled = containingId !== undefined && trips.status !== "loading"
  const trip = settled ? pickTrip(splitTrips(tripRows, todayYmd()), containingId, chosenId) : null
  const tripId = trip?.id ?? null

  // Read when rows arrive. The queries stay open when only the trip row changes.
  const tripZone = useRef(HOME_ZONE)
  tripZone.current = placeZone(spotOf(trip))

  // Only the open view stays live. The trip keeps its last rows while another view is open.
  const inTrip = view === "trip"
  useEffect(() => {
    if (!tripId || !inTrip) return
    setLive((prev) => (prev?.tripId === tripId ? prev : { tripId, rows: LOADING_ROWS }))
    const filter = tripFilter(rawId(pages.current.get(tripId)) ?? tripId)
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
      }, filter),
    ]
    return () => stops.forEach((stop) => stop())
  }, [tripId, inTrip, remember])

  // Names and links wait until the trip is on screen.
  const tripReady =
    settled && (!tripId || (live?.tripId === tripId && Object.values(live.rows).every((row) => row.status !== "loading")))
  const [extrasDue, setExtrasDue] = useState(false)
  if (tripReady && !extrasDue) setExtrasDue(true)
  useEffect(() => {
    if (!extrasDue) return
    void readOnce("wishlist", toWish, remember).then((state) =>
      setWishes((prev) => (prev.status === "loading" ? state : prev)),
    )
    void readOnce("areas", toArea, remember).then((state) =>
      setAreas(new Map(state.rows.map((area) => [area.id, area.name]))),
    )
  }, [extrasDue, remember])

  // Read each time the costs of the trip open, not kept live: the trip already has four live queries.
  const openTripId = useRef(tripId)
  openTripId.current = tripId
  const readExpenses = useCallback(() => {
    const id = openTripId.current
    if (!id) return
    const filter: NotionDataSourceFilter = {
      key: "viagem",
      relation: { contains: rawId(pages.current.get(id)) ?? id },
    }
    void readOnce("gastos", toExpense, remember, filter, `once:gastos:${id}`).then((state) => {
      if (openTripId.current === id) setExpenses({ tripId: id, state })
    })
  }, [remember])

  useEffect(() => {
    if (view !== "wishlist") return
    return follow("wishlist", "next:wishlist", toWish, remember, setWishes)
  }, [view, remember])

  // Read again on each visit. The rows of the last visit stay on screen meanwhile.
  useEffect(() => {
    if (view !== "past") return
    let stop = false
    const put = <K extends keyof PastData>(key: K) => (state: PastData[K]) => {
      if (!stop) setPast((prev) => ({ ...prev, [key]: state }))
    }
    void readOnce("estadias", toCost("precoTotal"), remember).then(put("stays"))
    void readOnce("transportes", toCost("custo"), remember).then(put("transports"))
    void readOnce("locais", toLinkedPlace, remember).then(put("places"))
    void readOnce("gastos", toExpense, remember, { key: "viagem", relation: { isNotEmpty: true } }).then(put("expenses"))
    return () => {
      stop = true
    }
  }, [view, remember])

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
    if (!live || live.tripId !== tripId) return LOADING_ROWS
    const merged = mergeCreated(live.rows, created, live.tripId, HOME_ZONE)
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
      const result = await update(pages.current.get(id), properties)
      if (result.ok) window.setTimeout(clear, PATCH_LIFE_MS)
      else {
        clear()
        setNotice({ text: result.message, bad: true })
      }
    },
    [],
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
        const tripPage = tripId ? rawId(pages.current.get(tripId)) : null
        if (!trip || !tripId || !tripPage) return { ok: false, message: "A viagem ainda não carregou." }
        setNotice(null)
        const saved = await insert(createArgs(entry, tripPage, trip, zone))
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
          const result = await update(pages.current.get(known.id), renamed ? { destino, ...rest } : rest)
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
        const raw = rawId(pages.current.get(id))
        if (wish && raw && !wish.tripIds.includes(id)) {
          const result = await update(pages.current.get(wish.id), {
            destinoPlaneado: { type: "relation", relation: [{ id: raw }] },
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
        void update(pages.current.get(id), { estado: { type: "select", select: { name: status } } }).then((result) => {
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
        const result = await setArchived(pages.current.get(id), true)
        if (!result.ok) setRemoved((prev) => without(prev, id))
        return result
      },
      unremove: async (id) => {
        const result = await setArchived(pages.current.get(id), false)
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
        const result = await update(pages.current.get(tripId), { pessoas: { type: "number", number: count } })
        if (result.ok) holdTrip(tripId, { people: count })
        return result
      },
      open: (_kind: OpenKind, id) => {
        const page = pages.current.get(id)
        if (!page) return
        void openPage(page, { mode: "side_peek" }).then((result) => {
          if (result.status === "error") setNotice({ text: "Não foi possível abrir a página.", bad: true })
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
    [trip, tripId, zone, rows, tripRows, wishRows, patchPlace, dateTo, holdTrip, holdWish],
  )

  const pastData = useMemo<PastData>(() => {
    const byId = new Map(tripRows.map((trip) => [trip.id, trip]))
    return { ...past, places: { ...past.places, rows: past.places.rows.map((place) => labelled(place, byId)) } }
  }, [past, tripRows])

  return {
    data: {
      trips: settled ? { ...trips, rows: tripRows } : emptySource(),
      containingId: containingId ?? null,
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

/** The id as Notion gave it. Ids without dashes compare well but do not always write well. */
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
  const place = toPlace(item)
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
    tripIds: relationOf(item.data, "destinos"),
    cost: place.cost,
  }
}

/** Adds what only the trip knows: its name, and its year when the place has no date. */
function labelled(place: LinkedPlace, trips: ReadonlyMap<string, Trip>): LinkedPlace {
  const trip = trips.get(place.tripIds[0] ?? "")
  return { ...place, trip: trip?.title ?? "", year: yearOf(place.date, trip?.start ?? null) }
}
