import {
  NotionDataSource,
  type DataSourceQueryItem,
  type NotionDataSourceFilter,
} from "@notionhq/custom-blocks/data-sources"
import { openPage } from "@notionhq/custom-blocks/navigation"
import { createPage, type NotionPage } from "@notionhq/custom-blocks/pages"
import { useContainingPage } from "@notionhq/custom-blocks/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { todayYmd } from "../../../shared/dates.ts"
import { idFromUrl } from "../../../shared/ids.ts"
import { movePlaceDate } from "../../../shared/itinerary.ts"
import { pickTrip, splitTrips, type TransportRow, type Trip, type Wish } from "../../../shared/nextTrip.ts"
import { yearOf, type MapPlace } from "../../../shared/placesMap.ts"
import {
  checkboxOf,
  coordsOf,
  dateRangeOf,
  numberOf,
  pageIdOf,
  placeOf,
  relationOf,
  selectOf,
  titleOf,
} from "../../../shared/props.ts"
import { loadSource, QUERY_DEADLINE_MS, ROW_LIMIT, tripFilter } from "../../../shared/query.ts"
import { emptySource, settle, type SourceState } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { placeProps, stayProps, transportProps, type Draft } from "../../../shared/tripDrafts.ts"
import { applyPatches, isLanded, mergeCreated, stillWaiting, type Created, type PlacePatch } from "./local.ts"
import type { Actions, NextTripData, OpenKind, TripPlace, TripRows, WriteResult } from "./model.ts"

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
/** How long to wait for the page that holds the block before opening on the next trip. */
const CONTAINING_DEADLINE_MS = 3000
/** After a confirmed write, how long the local value may stand in for the live one. */
const PATCH_LIFE_MS = 15_000
const WRITE_DEADLINE_MS = 20_000

const LOADING_ROWS: TripRows = { stays: emptySource(), transports: emptySource(), places: emptySource() }

type Item = DataSourceQueryItem
type Notice = { text: string; bad: boolean } | null

function toTrip(item: Item): Trip {
  const range = dateRangeOf(item.data, "data")
  const coords = coordsOf(item.data, "mapa")
  return {
    id: pageIdOf(item),
    title: titleOf(item.data, "destino"),
    start: range.start,
    end: range.end,
    people: numberOf(item.data, "pessoas"),
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
  }
}

function toStay(item: Item): StayRow {
  const range = dateRangeOf(item.data, "estadia")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "name"),
    address: placeOf(item.data, "morada"),
    checkIn: range.start,
    checkOut: range.end,
    conditions: selectOf(item.data, "condicoes"),
    status: selectOf(item.data, "estado"),
    price: numberOf(item.data, "precoTotal"),
    paid: numberOf(item.data, "pago"),
  }
}

function toTransport(item: Item): TransportRow {
  const range = dateRangeOf(item.data, "data")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "transporte"),
    kind: selectOf(item.data, "tipo"),
    start: range.start,
    end: range.end,
    cost: numberOf(item.data, "custo"),
    paid: numberOf(item.data, "pago"),
  }
}

function toPlace(item: Item): TripPlace {
  const range = dateRangeOf(item.data, "data")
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
    areaIds: [],
    lat: coords?.lat ?? null,
    lon: coords?.lon ?? null,
    address: placeOf(item.data, "morada"),
  }
}

function toWish(item: Item): Wish {
  const range = dateRangeOf(item.data, "data")
  return {
    id: pageIdOf(item),
    name: titleOf(item.data, "destino"),
    status: selectOf(item.data, "estado"),
    start: range.start,
    end: range.end,
    flights: numberOf(item.data, "voos"),
    stay: numberOf(item.data, "estadia"),
    tripIds: relationOf(item.data, "destinoPlaneado"),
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
): Promise<SourceState<T>> {
  try {
    const loaded = await loadSource(NotionDataSource.fromKey(key))
    remember(loaded.items)
    return settle(`once:${key}`, loaded.items.map(toRow), loaded.capped, loaded.hasMore, loaded.failed)
  } catch {
    return settle<T>(`once:${key}`, [], false, false, true)
  }
}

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
  chosenId: string | null
  choose: (id: string) => void
  actions: Actions
  notice: Notice
} {
  const containingId = useContainingId()
  const [trips, setTrips] = useState<SourceState<Trip>>(emptySource)
  const [live, setLive] = useState<{ tripId: string; rows: TripRows } | null>(null)
  const [wishes, setWishes] = useState<SourceState<Wish>>(emptySource)
  const [allPlaces, setAllPlaces] = useState<SourceState<MapPlace>>(emptySource)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [created, setCreated] = useState<Created[]>([])
  const [patches, setPatches] = useState<ReadonlyMap<string, PlacePatch>>(new Map())
  const [people, setPeopleLocal] = useState<ReadonlyMap<string, number>>(new Map())
  const [notice, setNotice] = useState<Notice>(null)
  const pages = useRef(new Map<string, NotionPage>())
  const writes = useRef(new Map<string, number>())

  const remember = useCallback<Remember>((items) => {
    for (const item of items) pages.current.set(pageIdOf(item), item.page)
  }, [])

  useEffect(() => follow("destinos", "next:destinos", toTrip, remember, setTrips), [remember])

  const tripRows = useMemo(
    () => trips.rows.map((trip) => (people.has(trip.id) ? { ...trip, people: people.get(trip.id)! } : trip)),
    [trips.rows, people],
  )
  const settled = containingId !== undefined && trips.status !== "loading"
  const tripId = settled ? (pickTrip(splitTrips(tripRows, todayYmd()), containingId, chosenId)?.id ?? null) : null

  useEffect(() => {
    if (!tripId) return
    setLive({ tripId, rows: LOADING_ROWS })
    const filter = tripFilter(rawId(pages.current.get(tripId)) ?? tripId)
    const put = <K extends keyof TripRows>(key: K) => (state: TripRows[K]) =>
      setLive((prev) =>
        prev?.tripId === tripId ? { tripId, rows: { ...prev.rows, [key]: state } } : prev,
      )
    const stops = [
      follow("estadias", `next:estadias:${tripId}`, toStay, remember, put("stays"), filter),
      follow("transportes", `next:transportes:${tripId}`, toTransport, remember, put("transports"), filter),
      follow("locais", `next:locais:${tripId}`, toPlace, remember, put("places"), filter),
    ]
    return () => stops.forEach((stop) => stop())
  }, [tripId, remember])

  // The Wishlist waits until the trip is on screen.
  const tripReady =
    settled && (!tripId || (live?.tripId === tripId && Object.values(live.rows).every((row) => row.status !== "loading")))
  useEffect(() => {
    if (!tripReady || wishes.status !== "loading") return
    let stop = false
    void readOnce("wishlist", toWish, remember).then((state) => {
      if (!stop) setWishes(state)
    })
    return () => {
      stop = true
    }
  }, [tripReady, wishes.status, remember])

  // The live rows take over from local ones as soon as they catch up.
  useEffect(() => {
    if (!live) return
    setCreated((prev) => stillWaiting(prev, live.rows))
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
    const merged = mergeCreated(live.rows, created, live.tripId, TIME_ZONE)
    return { ...merged, places: { ...merged.places, rows: applyPatches(merged.places.rows, patches) } }
  }, [live, tripId, created, patches])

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

  const actions = useMemo<Actions>(
    () => ({
      create: async (entry) => {
        const tripPage = tripId ? rawId(pages.current.get(tripId)) : null
        if (!tripId || !tripPage) return { ok: false, message: "A viagem ainda não carregou." }
        setNotice(null)
        const result = await withDeadline(createPage(createArgs(entry, tripPage)))
        if (!result) return { ok: false, message: UNSURE }
        if (result.status === "error") {
          return { ok: false, message: `${result.error.message || "Erro ao gravar."} ${UNSURE}` }
        }
        const id = pageIdOf({ page: result.page as { target: { pageId?: string } } })
        pages.current.set(id, result.page)
        setCreated((prev) => [...prev, { id, tripId, entry }])
        setNotice({ text: "Guardado no Notion.", bad: false })
        return { ok: true }
      },
      move: (id, day) => {
        const place = rows.places.rows.find((row) => row.id === id)
        if (!place) return
        const date = movePlaceDate(place.dateStart, place.dateEnd, day)
        void patchPlace(
          id,
          { dateStart: date?.start ?? null, dateEnd: date?.end ?? null },
          { data: { type: "date", date } },
        )
      },
      visit: (id, visited) =>
        void patchPlace(id, { visited }, { visitado: { type: "checkbox", checkbox: visited } }),
      setPeople: async (count) => {
        if (!tripId) return { ok: false, message: "A viagem ainda não carregou." }
        const result = await update(pages.current.get(tripId), { pessoas: { type: "number", number: count } })
        if (result.ok) {
          setPeopleLocal((prev) => new Map(prev).set(tripId, count))
          window.setTimeout(
            () =>
              setPeopleLocal((prev) => {
                if (prev.get(tripId) !== count) return prev
                const next = new Map(prev)
                next.delete(tripId)
                return next
              }),
            PATCH_LIFE_MS,
          )
        }
        return result
      },
      open: (_kind: OpenKind, id) => {
        const page = pages.current.get(id)
        if (!page) return
        void openPage(page, { mode: "side_peek" }).then((result) => {
          if (result.status === "error") setNotice({ text: "Não foi possível abrir a página.", bad: true })
        })
      },
      loadAllPlaces: () => {
        const tripById = new Map(trips.rows.map((trip) => [trip.id, trip]))
        void readOnce("locais", (item) => toMapPlace(item, tripById), remember).then(setAllPlaces)
      },
    }),
    [tripId, rows, patchPlace, trips.rows, remember],
  )

  return {
    data: {
      trips: settled ? { ...trips, rows: tripRows } : emptySource(),
      containingId: containingId ?? null,
      rows,
      wishes,
      allPlaces,
    },
    chosenId,
    choose: setChosenId,
    actions,
    notice,
  }
}

/** The id as Notion gave it. Ids without dashes compare well but do not always write well. */
function rawId(page: NotionPage | undefined): string | null {
  const target = page?.target
  return target && "pageId" in target ? target.pageId : null
}

function createArgs(entry: Draft, tripPage: string): Parameters<typeof createPage>[0] {
  if (entry.kind === "transport") {
    return {
      parent: NotionDataSource.fromKey("transportes"),
      properties: transportProps(entry.draft, tripPage, TIME_ZONE),
    }
  }
  if (entry.kind === "stay") {
    return { parent: NotionDataSource.fromKey("estadias"), properties: stayProps(entry.draft, tripPage, TIME_ZONE) }
  }
  return { parent: NotionDataSource.fromKey("locais"), properties: placeProps(entry.draft, tripPage, TIME_ZONE) }
}

function toMapPlace(item: Item, trips: ReadonlyMap<string, Trip>): MapPlace {
  const place = toPlace(item)
  const trip = trips.get(relationOf(item.data, "destinos")[0] ?? "")
  return {
    id: place.id,
    name: place.name,
    trip: trip?.title ?? "",
    year: yearOf(place.dateStart, trip?.start ?? null),
    date: place.dateStart?.slice(0, 10) ?? null,
    category: place.category,
    visited: place.visited,
    lat: place.lat,
    lon: place.lon,
    address: place.address,
    image: null,
  }
}
