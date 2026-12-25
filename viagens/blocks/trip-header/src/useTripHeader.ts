import { NotionDataSource } from "@notionhq/custom-blocks/data-sources"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { usePage } from "@notionhq/custom-blocks/react"
import { useEffect, useRef, useState } from "react"
import { idFromUrl } from "../../../shared/ids.ts"
import {
  checkboxOf,
  dateRangeOf,
  numberOf,
  pageIdOf,
  placeOf,
  selectOf,
  titleOf,
} from "../../../shared/props.ts"
import { loadSource, runPool, tripFilter } from "../../../shared/query.ts"
import { emptySource, settle } from "../../../shared/signal.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { HeaderData, PlaceRow, TransportRow, TripPage } from "./model.ts"

const EMPTY: HeaderData = {
  trip: emptySource(),
  stays: emptySource(),
  transports: emptySource(),
  places: emptySource(),
}

let lastTrip: TripPage | null = null

function readTrip(data: Parameters<typeof titleOf>[0]): TripPage {
  const range = dateRangeOf(data, "data")
  return {
    id: idFromUrl(data.url) ?? "containing",
    title: titleOf(data, "destino"),
    start: range.start,
    end: range.end,
    people: numberOf(data, "pessoas"),
  }
}

export function useTripHeader(page: NotionPage): HeaderData {
  const snap = usePage(page)
  const [data, setData] = useState<HeaderData>(EMPTY)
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
      const trip = readTrip(snap)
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
      let estadias: NotionDataSource
      let transportes: NotionDataSource
      let locais: NotionDataSource
      try {
        estadias = NotionDataSource.fromKey("estadias")
        transportes = NotionDataSource.fromKey("transportes")
        locais = NotionDataSource.fromKey("locais")
      } catch {
        if (gen.current !== my) return
        setData((prev) => ({
          ...prev,
          stays: { ...emptySource(), status: "no-signal" },
          transports: { ...emptySource(), status: "no-signal" },
          places: { ...emptySource(), status: "no-signal" },
        }))
        return
      }

      const tripId = lastTrip?.id && lastTrip.id !== "containing" ? lastTrip.id : null
      const filter = tripFilter(tripId ?? page)
      const next: Pick<HeaderData, "stays" | "transports" | "places"> = {
        stays: emptySource(),
        transports: emptySource(),
        places: emptySource(),
      }

      await runPool([
        async () => {
          const loaded = await loadSource(estadias, filter)
          next.stays = settle(
            `estadias:${cacheKey}`,
            loaded.items.map((item) => {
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
              } satisfies StayRow
            }),
            loaded.capped,
            loaded.hasMore,
            loaded.failed,
          )
        },
        async () => {
          const loaded = await loadSource(transportes, filter)
          next.transports = settle(
            `transportes:${cacheKey}`,
            loaded.items.map(
              (item) =>
                ({
                  id: pageIdOf(item),
                  name: titleOf(item.data, "transporte"),
                  cost: numberOf(item.data, "custo"),
                  paid: numberOf(item.data, "pago"),
                }) satisfies TransportRow,
            ),
            loaded.capped,
            loaded.hasMore,
            loaded.failed,
          )
        },
        async () => {
          const loaded = await loadSource(locais, filter)
          next.places = settle(
            `locais:${cacheKey}`,
            loaded.items.map(
              (item) =>
                ({
                  id: pageIdOf(item),
                  name: titleOf(item.data, "name"),
                  status: selectOf(item.data, "estado"),
                  visited: checkboxOf(item.data, "visitado"),
                  cost: numberOf(item.data, "custo"),
                }) satisfies PlaceRow,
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

  return data
}

export { EMPTY as emptyHeader }
