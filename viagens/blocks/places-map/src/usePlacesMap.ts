import { NotionDataSource } from "@notionhq/custom-blocks/data-sources"
import { useEffect, useRef, useState } from "react"
import { normId } from "../../../shared/ids.ts"
import { yearOf, type MapPlace, type MapTrip } from "../../../shared/placesMap.ts"
import {
  checkboxOf,
  coordsOf,
  dateRangeOf,
  imageOf,
  pageIdOf,
  relationOf,
  selectOf,
  titleOf,
} from "../../../shared/props.ts"
import { loadSource, runPool } from "../../../shared/query.ts"
import { emptySource, settle } from "../../../shared/signal.ts"
import type { MapData } from "./App.tsx"

export const emptyMap: MapData = {
  places: emptySource(),
  trips: emptySource(),
}

export function usePlacesMap(): MapData {
  const [data, setData] = useState<MapData>(emptyMap)
  const gen = useRef(0)

  useEffect(() => {
    let stop = false
    async function load() {
      const my = ++gen.current
      let placesSource: NotionDataSource
      let tripsSource: NotionDataSource
      try {
        placesSource = NotionDataSource.fromKey("locais")
        tripsSource = NotionDataSource.fromKey("destinos")
      } catch {
        if (stop || gen.current !== my) return
        setData({
          places: settle("map-places", [], false, false, true),
          trips: settle("map-trips", [], false, false, true),
        })
        return
      }

      const [placeLoad, tripLoad] = await runPool([
        () => loadSource(placesSource),
        () => loadSource(tripsSource),
      ])
      if (stop || gen.current !== my) return

      const trips: MapTrip[] = tripLoad.items.map((item) => ({
        id: pageIdOf(item),
        name: titleOf(item.data, "destino"),
        start: dateRangeOf(item.data, "data").start,
      }))
      const tripById = new Map(trips.map((trip) => [normId(trip.id), trip]))
      const places: MapPlace[] = placeLoad.items.map((item) => {
        const coords = coordsOf(item.data, "morada")
        const tripId = relationOf(item.data, "destinos")[0] ?? ""
        const trip = tripById.get(normId(tripId))
        const date = dateRangeOf(item.data, "data").start
        return {
          id: pageIdOf(item),
          name: titleOf(item.data, "name"),
          trip: trip?.name ?? "",
          year: yearOf(date, trip?.start ?? null),
          date: date ? date.slice(0, 10) : null,
          category: selectOf(item.data, "categoria"),
          visited: checkboxOf(item.data, "visitado"),
          lat: coords?.lat ?? null,
          lon: coords?.lon ?? null,
          address: coords?.address ?? null,
          image: imageOf(item.data, "imagem"),
        }
      })
      setData({
        places: settle("map-places", places, placeLoad.capped, placeLoad.hasMore, placeLoad.failed),
        trips: settle(
          "map-trips",
          trips.map((trip) => ({ id: trip.id, name: trip.name })),
          tripLoad.capped,
          tripLoad.hasMore,
          tripLoad.failed,
        ),
      })
    }
    void load()
    return () => {
      stop = true
    }
  }, [])

  return data
}
