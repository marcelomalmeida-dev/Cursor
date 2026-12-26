import { useMemo } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { MapView } from "../../../shared/MapView.tsx"
import type { Trip } from "../../../shared/nextTrip.ts"
import { tripPins } from "../../../shared/placesMap.ts"
import { travelLog, type PastTrip } from "../../../shared/travelLog.ts"
import { Cover } from "./Cover.tsx"
import type { PastData } from "./model.ts"
import { euro, rangeYear } from "./text.ts"

export function Past({
  trips,
  data,
  onChoose,
}: {
  trips: Trip[]
  data: PastData
  onChoose: (id: string) => void
}) {
  const sources = [data.stays, data.transports, data.places]
  const failed = sources.some((source) => source.status === "no-signal")
  const log = useMemo(
    () =>
      travelLog({
        past: trips,
        stays: data.stays.rows,
        transports: data.transports.rows,
        places: data.places.rows,
        expenses: data.expenses.rows,
      }),
    [trips, data],
  )
  // The trips, not their places: each trip has its own map for those.
  const pins = useMemo(() => tripPins(trips, data.places.rows), [trips, data.places.rows])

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
      {pins.length ? (
        <section className="trip-map past-map" aria-label="Mapa">
          <MapView
            places={pins}
            selectedId={null}
            onSelect={onChoose}
            wheelZoom={false}
            maxFitZoom={8}
            named
          />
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
