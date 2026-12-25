import { useMemo, useState } from "react"
import { formatDayPt, formatRangePt } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import { formatEuro } from "../../../shared/money.ts"
import type { Trip } from "../../../shared/nextTrip.ts"
import { filterYear } from "../../../shared/placesMap.ts"
import { travelLog, type PastTrip } from "../../../shared/travelLog.ts"
import type { Actions, PastData } from "./model.ts"
import { Picked } from "./Side.tsx"
import { plural } from "./text.ts"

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
  const [year, setYear] = useState("todos")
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
  const visible = useMemo(() => filterYear(places, year), [places, year])
  const selected = visible.find((place) => place.id === selectedId) ?? null
  const shown = log.filter((entry) => year === "todos" || entry.year === year)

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
      <div className="filters" role="group" aria-label="Ano">
        {["todos", ...log.map((entry) => entry.year)].map((entry) => (
          <button
            key={entry}
            type="button"
            aria-pressed={year === entry}
            onClick={() => {
              setYear(entry)
              setSelectedId(null)
            }}
          >
            {entry === "todos" ? "Todas" : entry}
          </button>
        ))}
      </div>
      {failed ? <p className="banner">Nem tudo chegou. Os custos e os locais podem estar incompletos.</p> : null}
      {sources.some((source) => source.hasMore) ? (
        <p className="banner">Há mais de 999 linhas numa das bases. Os números podem estar incompletos.</p>
      ) : null}
      <div className="layout past">
        <div className="main">
          {shown.map((entry) => (
            <section key={entry.year} className="section" aria-labelledby={`year-${entry.year}`}>
              <h2 id={`year-${entry.year}`}>
                {entry.year}
                {entry.spent !== null && !failed ? (
                  <span className="h2-note">{formatEuro(entry.spent)} registados</span>
                ) : null}
              </h2>
              <ul className="rows">
                {entry.trips.map((row) => (
                  <PastRow key={row.trip.id} row={row} failed={failed} onChoose={onChoose} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        <section className="section past-map" aria-labelledby="past-map-title">
          <h2 id="past-map-title">Por onde já andaste</h2>
          {loading ? <p className="quiet">A carregar os locais…</p> : null}
          {visible.length ? (
            <MapView places={visible} selectedId={selected?.id ?? null} onSelect={setSelectedId} wheelZoom={false} />
          ) : null}
          {selected ? (
            <Picked
              place={selected}
              when={[selected.trip, selected.date ? formatDayPt(selected.date) : null].filter(Boolean).join(" · ")}
              actions={actions}
            />
          ) : loading || failed ? null : (
            <p className="quiet">
              {visible.length
                ? `${plural(visible.length, "local", "locais")}. Escolhe um pino para ver qual é.`
                : "Sem locais registados neste ano."}
            </p>
          )}
        </section>
      </div>
    </>
  )
}

function PastRow({
  row,
  failed,
  onChoose,
}: {
  row: PastTrip
  failed: boolean
  onChoose: (id: string) => void
}) {
  const { trip } = row
  const facts = [
    row.days ? plural(row.days, "dia", "dias") : null,
    trip.people ? plural(trip.people, "pessoa", "pessoas") : null,
    row.places ? `${row.visited} de ${plural(row.places, "local visitado", "locais visitados")}` : null,
  ].filter(Boolean)
  return (
    <li className="row">
      <div className="row-text">
        <button type="button" className="link" onClick={() => onChoose(trip.id)}>
          {trip.title || "Viagem"}
        </button>
        <p className="row-meta">{formatRangePt(trip.start, trip.end)}</p>
        {facts.length ? <p className="row-meta">{facts.join(" · ")}</p> : null}
      </div>
      {row.spent !== null && !failed ? <span className="figure">{formatEuro(row.spent)}</span> : null}
    </li>
  )
}
