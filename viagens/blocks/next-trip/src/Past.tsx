import { useMemo, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { MapView } from "../../../shared/MapView.tsx"
import type { Trip } from "../../../shared/nextTrip.ts"
import type { MapPlace } from "../../../shared/placesMap.ts"
import { travelLog, type PastTrip } from "../../../shared/travelLog.ts"
import { Cover } from "./Cover.tsx"
import type { Actions, PastData } from "./model.ts"
import { Picked } from "./Side.tsx"
import { euro, rangeYear } from "./text.ts"

export function Past({
  trips,
  data,
  onChoose,
  actions,
}: {
  trips: Trip[]
  data: PastData
  onChoose: (id: string) => void
  actions: Actions
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const sources = [data.stays, data.transports, data.places]
  const failed = sources.some((source) => source.status === "no-signal")
  const log = useMemo(
    () =>
      travelLog({
        past: trips,
        costs: [...data.stays.rows, ...data.transports.rows],
        places: data.places.rows,
        expenses: data.expenses.rows,
      }),
    [trips, data],
  )
  // Every past trip gets a pin, also the ones with no places written down.
  const pins = useMemo<MapPlace[]>(() => {
    const past = new Set(trips.map((trip) => trip.id))
    const places = data.places.rows.filter((place) => place.tripIds.some((id) => past.has(id)))
    const covered = new Set(places.filter((place) => spotOf(place)).flatMap((place) => place.tripIds))
    return [
      ...places,
      ...trips
        .filter((trip) => spotOf(trip) && !covered.has(trip.id))
        .map((trip) => ({
          id: trip.id,
          name: trip.title,
          trip: trip.title,
          year: null,
          date: null,
          category: null,
          visited: true,
          lat: trip.lat,
          lon: trip.lon,
          address: null,
          image: null,
        })),
    ]
  }, [trips, data.places.rows])
  const selected = pins.find((place) => place.id === selectedId) ?? null

  if (!trips.length) {
    return (
      <div className="head">
        <h1>Passadas</h1>
        <p className="when">Ainda não há viagens concluídas.</p>
      </div>
    )
  }
  return (
    <>
      <h1 className="sr-only">Passadas</h1>
      {failed ? <p className="banner">Nem tudo chegou. Os custos e os locais podem estar incompletos.</p> : null}
      {sources.some((source) => source.hasMore) ? (
        <p className="banner">Há mais de 999 linhas numa das bases. Os números podem estar incompletos.</p>
      ) : null}
      {pins.some((pin) => spotOf(pin)) ? (
        <section className="trip-map past-map" aria-label="Mapa">
          <MapView
            places={pins}
            selectedId={selected?.id ?? null}
            onSelect={(id) => (trips.some((trip) => trip.id === id) ? onChoose(id) : setSelectedId(id))}
            wheelZoom={false}
          />
          {selected ? <Picked place={selected} actions={actions} /> : null}
        </section>
      ) : null}
      <ul className="cards">
        {log.flatMap((entry) =>
          entry.trips.map((row) => (
            <PastCard
              key={row.trip.id}
              row={row}
              loading={data.places.status === "loading"}
              failed={failed}
              onChoose={onChoose}
            />
          )),
        )}
      </ul>
    </>
  )
}

function PastCard({
  row,
  loading,
  failed,
  onChoose,
}: {
  row: PastTrip
  loading: boolean
  failed: boolean
  onChoose: (id: string) => void
}) {
  const { trip } = row
  return (
    <li className="card">
      {/* Waits for the photos of the places, so the map does not flash first. */}
      <Cover size="card" sources={coverList(trip.cover, ...row.photos)} spot={loading ? null : spotOf(trip)} />
      <div className="card-text">
        <div className="card-title">
          <button type="button" className="link card-open" onClick={() => onChoose(trip.id)}>
            {trip.title || "Viagem"}
          </button>
          {row.spent !== null && !failed ? <span className="figure">{euro(row.spent)}</span> : null}
        </div>
        <p className="card-line">{rangeYear(trip.start, trip.end)}</p>
      </div>
    </li>
  )
}
