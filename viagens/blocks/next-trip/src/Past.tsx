import { useMemo, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import type { Trip } from "../../../shared/nextTrip.ts"
import { travelLog, type PastTrip } from "../../../shared/travelLog.ts"
import { Cover } from "./Cover.tsx"
import type { Actions, PastData } from "./model.ts"
import { Picked } from "./Side.tsx"
import { euro, plural, rangeYear } from "./text.ts"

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
  const loading = sources.some((source) => source.status === "loading")
  const failed = sources.some((source) => source.status === "no-signal")
  const log = useMemo(
    () =>
      travelLog({
        past: trips,
        costs: [...data.stays.rows, ...data.transports.rows],
        places: data.places.rows,
      }),
    [trips, data],
  )
  // Only past trips: places of the next ones have their own map.
  const places = useMemo(() => {
    const past = new Set(trips.map((trip) => trip.id))
    return data.places.rows.filter((place) => place.tripIds.some((id) => past.has(id)))
  }, [trips, data.places.rows])
  const selected = places.find((place) => place.id === selectedId) ?? null
  const spent = log.filter((entry) => entry.spent !== null)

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
      <div className="head">
        <h1>Passadas</h1>
        <p className="when">
          {plural(trips.length, "viagem", "viagens")}
          {data.places.status === "ready"
            ? ` · ${plural(places.filter((place) => place.visited).length, "local visitado", "locais visitados")}`
            : ""}
        </p>
      </div>
      {failed ? <p className="banner">Nem tudo chegou. Os custos e os locais podem estar incompletos.</p> : null}
      {sources.some((source) => source.hasMore) ? (
        <p className="banner">Há mais de 999 linhas numa das bases. Os números podem estar incompletos.</p>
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
      <div className="layout after-section">
        <section className="section past-map" aria-labelledby="past-map-title">
          <h2 id="past-map-title">Mapa</h2>
          {loading && !places.length ? <div className="map" aria-hidden="true" /> : null}
          {places.length ? (
            <MapView places={places} selectedId={selected?.id ?? null} onSelect={setSelectedId} wheelZoom={false} />
          ) : null}
          {selected ? (
            <Picked
              place={selected}
              when={[selected.trip, selected.date ? formatDayPt(selected.date) : null].filter(Boolean).join(" · ")}
              actions={actions}
            />
          ) : loading || failed || places.length ? null : (
            <p className="quiet">Ainda sem locais registados.</p>
          )}
        </section>
        {spent.length && !failed ? (
          <section className="section" aria-labelledby="years-title">
            <h2 id="years-title">Custos registados</h2>
            <dl className="split-lines plain-lines">
              {spent.map((entry) => (
                <div key={entry.year}>
                  <dt>{entry.year}</dt>
                  <dd>{euro(entry.spent!)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </div>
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
  const facts = [
    row.days ? plural(row.days, "dia", "dias") : null,
    trip.people ? plural(trip.people, "pessoa", "pessoas") : null,
    row.spent !== null && !failed ? euro(row.spent) : null,
  ].filter(Boolean)
  return (
    <li className="card">
      {/* Waits for the photos of the places, so the map does not flash first. */}
      <Cover size="card" sources={coverList(trip.cover, ...row.photos)} spot={loading ? null : spotOf(trip)} />
      <div className="card-text">
        <button type="button" className="link card-open" onClick={() => onChoose(trip.id)}>
          {trip.title || "Viagem"}
        </button>
        <p className="card-line">{rangeYear(trip.start, trip.end)}</p>
        {facts.length || loading ? <p className="card-line">{facts.join(" · ") || "\u00a0"}</p> : null}
      </div>
    </li>
  )
}
