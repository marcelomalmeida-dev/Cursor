import { useMemo, useState } from "react"
import { formatDayPt, formatRangePt, ymd } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import { formatEuro } from "../../../shared/money.ts"
import type { Idea, Trip } from "../../../shared/nextTrip.ts"
import { filterYear, yearsOf, type MapPlace } from "../../../shared/placesMap.ts"
import type { SourceState } from "../../../shared/signal.ts"
import type { Actions } from "./model.ts"
import { plural, rangeShort } from "./text.ts"

export function Ideas({
  ideas,
  noSignal,
  open,
  actions,
}: {
  ideas: Idea[]
  noSignal: boolean
  open: boolean
  actions: Actions
}) {
  if (!ideas.length && !noSignal) return null
  return (
    <details className="drawer" open={open || undefined}>
      <summary>
        Ideias <span className="count-word">{ideas.length}</span>
      </summary>
      {noSignal ? <p className="banner">A Wishlist não respondeu. Podem faltar ideias.</p> : null}
      <ul className="rows">
        {ideas.map((idea) => {
          const from = ymd(idea.start)
          const to = ymd(idea.end)
          return (
            <li key={idea.id} className="row">
              <div className="row-text">
                <button
                  type="button"
                  className="link"
                  onClick={() => actions.open(idea.source === "trip" ? "trip" : "wish", idea.id)}
                >
                  {idea.name}
                </button>
                <p className="row-meta">
                  {[
                    from ? `${rangeShort(from, to ?? from)} ${from.slice(0, 4)}` : "Sem datas",
                    idea.flights ? `voos ${formatEuro(idea.flights)}` : null,
                    idea.stay ? `estadia ${formatEuro(idea.stay)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

export function Past({
  trips,
  places,
  onChoose,
  actions,
}: {
  trips: Trip[]
  places: SourceState<MapPlace>
  onChoose: (id: string) => void
  actions: Actions
}) {
  const [opened, setOpened] = useState(false)
  const [year, setYear] = useState("todos")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const visible = useMemo(() => filterYear(places.rows, year), [places.rows, year])
  const selected = visible.find((place) => place.id === selectedId) ?? null
  if (!trips.length) return null
  return (
    <details
      className="drawer"
      onToggle={(event) => {
        if (event.currentTarget.open && !opened) {
          setOpened(true)
          actions.loadAllPlaces()
        }
      }}
    >
      <summary>
        Passadas <span className="count-word">{trips.length}</span>
      </summary>
      {opened ? (
        <div className="past">
          <ul className="rows">
            {trips.map((trip) => (
              <li key={trip.id} className="row">
                <div className="row-text">
                  <button type="button" className="link" onClick={() => onChoose(trip.id)}>
                    {trip.title || "Viagem"}
                  </button>
                  <p className="row-meta">
                    {formatRangePt(trip.start, trip.end)} {trip.start?.slice(0, 4)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="past-map">
            <div className="filters" role="group" aria-label="Ano">
              {["todos", ...yearsOf(places.rows)].map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={year === entry}
                  onClick={() => {
                    setYear(entry)
                    setSelectedId(null)
                  }}
                >
                  {entry === "todos" ? "Todos" : entry}
                </button>
              ))}
            </div>
            {places.status === "loading" ? <p className="quiet">A carregar os locais…</p> : null}
            {places.status === "no-signal" ? <p className="banner">Os locais não chegaram todos.</p> : null}
            {places.hasMore ? <p className="banner">Há mais de 999 locais. Faltam alguns no mapa.</p> : null}
            {places.rows.length ? (
              <MapView
                places={visible}
                selectedId={selected?.id ?? null}
                onSelect={setSelectedId}
                wheelZoom={false}
              />
            ) : null}
            {selected ? (
              <div className="picked" role="status">
                <button type="button" className="link" onClick={() => actions.open("place", selected.id)}>
                  {selected.name}
                </button>
                <p className="row-meta">
                  {[selected.trip, selected.date ? formatDayPt(selected.date) : null, selected.address]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            ) : places.rows.length ? (
              <p className="quiet">{plural(visible.length, "local", "locais")}. Escolhe um pino para ver qual é.</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </details>
  )
}
