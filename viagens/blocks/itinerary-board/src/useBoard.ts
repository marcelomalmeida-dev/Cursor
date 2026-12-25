import { NotionDataSource } from "@notionhq/custom-blocks/data-sources"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { usePage } from "@notionhq/custom-blocks/react"
import { useCallback, useEffect, useRef, useState } from "react"
import { idFromUrl } from "../../../shared/ids.ts"
import type { PlaceCard } from "../../../shared/itinerary.ts"
import {
  checkboxOf,
  dateRangeOf,
  numberOf,
  pageIdOf,
  relationOf,
  selectOf,
  titleOf,
} from "../../../shared/props.ts"
import { loadSource, runPool, tripFilter } from "../../../shared/query.ts"
import { emptySource, settle } from "../../../shared/signal.ts"
import type { AreaRow, BoardData, BoardTrip } from "./sample.ts"
import {
  optimisticMove,
  optimisticVisit,
  rollbackPlace,
  writePlaceDate,
  writeVisited,
} from "./writes.ts"

const EMPTY: BoardData = {
  trip: emptySource(),
  places: emptySource(),
  areas: emptySource(),
}

let lastTrip: BoardTrip | null = null

export function useBoard(page: NotionPage): {
  data: BoardData
  error: string | null
  move: (id: string, day: string | null) => Promise<void>
  visit: (id: string, visited: boolean) => Promise<void>
} {
  const snap = usePage(page)
  const [data, setData] = useState<BoardData>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const pages = useRef(new Map<string, NotionPage>())
  const gen = useRef(0)

  useEffect(() => {
    const my = ++gen.current
    const deadline = window.setTimeout(() => {
      if (gen.current !== my) return
      setData((prev) =>
        prev.trip.status === "loading"
          ? {
              ...prev,
              trip: lastTrip
                ? { rows: [lastTrip], total: 1, capped: false, hasMore: false, status: "no-signal" }
                : { ...emptySource(), status: "no-signal" },
            }
          : prev,
      )
    }, 8000)

    if (snap.status === "success") {
      const range = dateRangeOf(snap, "data")
      const trip: BoardTrip = {
        id: idFromUrl(snap.url) ?? "containing",
        title: titleOf(snap, "destino"),
        start: range.start,
        end: range.end,
      }
      lastTrip = trip
      setData((prev) => ({
        ...prev,
        trip: { rows: [trip], total: 1, capped: false, hasMore: false, status: "ready" },
      }))
    } else if (snap.status === "error") {
      setData((prev) => ({
        ...prev,
        trip: lastTrip
          ? { rows: [lastTrip], total: 1, capped: false, hasMore: false, status: "no-signal" }
          : { ...emptySource(), status: "no-signal" },
      }))
    }

    return () => window.clearTimeout(deadline)
  }, [snap])

  useEffect(() => {
    const my = ++gen.current
    const cacheKey = lastTrip?.id ?? "containing"

    async function load() {
      let locais: NotionDataSource
      let areas: NotionDataSource
      try {
        locais = NotionDataSource.fromKey("locais")
        areas = NotionDataSource.fromKey("areas")
      } catch {
        if (gen.current !== my) return
        setData((prev) => ({
          ...prev,
          places: { ...emptySource(), status: "no-signal" },
          areas: { ...emptySource(), status: "no-signal" },
        }))
        return
      }

      const tripId = lastTrip?.id && lastTrip.id !== "containing" ? lastTrip.id : null
      const filter = tripFilter(tripId ?? page)
      const next: Pick<BoardData, "places" | "areas"> = {
        places: emptySource(),
        areas: emptySource(),
      }

      await runPool([
        async () => {
          const loaded = await loadSource(locais, filter)
          const rows: PlaceCard[] = loaded.items.map((item) => {
            const range = dateRangeOf(item.data, "data")
            const id = pageIdOf(item)
            pages.current.set(id, item.page)
            return {
              id,
              name: titleOf(item.data, "name"),
              dateStart: range.start,
              dateEnd: range.end,
              status: selectOf(item.data, "estado"),
              visited: checkboxOf(item.data, "visitado"),
              cost: numberOf(item.data, "custo"),
              category: selectOf(item.data, "categoria"),
              transport: selectOf(item.data, "tipoTransporte"),
              areaIds: relationOf(item.data, "areas"),
            }
          })
          next.places = settle(`board-locais:${cacheKey}`, rows, loaded.capped, loaded.hasMore, loaded.failed)
        },
        async () => {
          const loaded = await loadSource(areas, filter)
          next.areas = settle(
            `board-areas:${cacheKey}`,
            loaded.items.map(
              (item) =>
                ({
                  id: pageIdOf(item),
                  name: titleOf(item.data, "area"),
                }) satisfies AreaRow,
            ),
            loaded.capped,
            loaded.hasMore,
            loaded.failed,
          )
        },
      ])

      if (gen.current !== my) return
      setData((prev) => ({ ...prev, ...next }))
    }

    void load()
  }, [page, data.trip.rows[0]?.id])

  const move = useCallback(async (id: string, day: string | null) => {
    const previous = data.places.rows.find((row) => row.id === id)
    if (!previous) return
    setError(null)
    setData((prev) => ({
      ...prev,
      places: { ...prev.places, rows: optimisticMove(prev.places.rows, id, day) },
    }))
    const result = await writePlaceDate(pages.current.get(id) ?? null, previous, day)
    if (!result.ok) {
      setData((prev) => ({
        ...prev,
        places: { ...prev.places, rows: rollbackPlace(prev.places.rows, previous) },
      }))
      setError(result.message)
    }
  }, [data.places.rows])

  const visit = useCallback(async (id: string, visited: boolean) => {
    const previous = data.places.rows.find((row) => row.id === id)
    if (!previous) return
    setError(null)
    setData((prev) => ({
      ...prev,
      places: { ...prev.places, rows: optimisticVisit(prev.places.rows, id, visited) },
    }))
    const result = await writeVisited(pages.current.get(id) ?? null, visited)
    if (!result.ok) {
      setData((prev) => ({
        ...prev,
        places: { ...prev.places, rows: rollbackPlace(prev.places.rows, previous) },
      }))
      setError(result.message)
    }
  }, [data.places.rows])

  return { data, error, move, visit }
}

export { EMPTY as emptyBoard }
