import { useMemo, useState } from "react"
import { formatDayPt, formatRangePt, timeLabel } from "../../../shared/dates.ts"
import {
  bucketPlaces,
  filterPlaces,
  UNSCHEDULED,
  type PlaceCard,
  type PlaceFilter,
} from "../../../shared/itinerary.ts"
import { formatEuro } from "../../../shared/money.ts"
import type { BoardData, ScenarioId } from "./sample.ts"
import { SCENARIOS } from "./sample.ts"

type Props = {
  theme: "light" | "dark"
  data: BoardData
  preview?: boolean
  scenario?: ScenarioId
  onScenario?: (id: ScenarioId) => void
  error?: string | null
  onMove?: (id: string, day: string | null) => void
  onVisit?: (id: string, visited: boolean) => void
}

const FILTERS: Array<{ id: PlaceFilter; label: string }> = [
  { id: "todos", label: "Todos" },
  { id: "confirmados", label: "Confirmados" },
  { id: "por-visitar", label: "Por visitar" },
]

export function App({
  theme,
  data,
  preview,
  scenario,
  onScenario,
  error,
  onMove,
  onVisit,
}: Props) {
  const [filter, setFilter] = useState<PlaceFilter>("todos")
  const [over, setOver] = useState<string | null>(null)
  const trip = data.trip.rows[0]
  const areas = useMemo(
    () => new Map(data.areas.rows.map((area) => [area.id, area.name])),
    [data.areas.rows],
  )
  const visible = filterPlaces(data.places.rows, filter)
  const buckets = bucketPlaces(visible, trip?.start ?? null, trip?.end ?? null)
  const tray = buckets.find((column) => column.day === null)
  const daysOnly = buckets.filter((column) => column.day)
  const columns = tray ? [tray, ...daysOnly] : daysOnly
  const days = daysOnly

  return (
    <div className="app" data-theme={theme}>
      {preview ? (
        <div className="preview-bar">
          {SCENARIOS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={scenario === entry.id}
              onClick={() => onScenario?.(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      ) : null}

      {error ? <div className="banner error">{error}</div> : null}
      {[data.trip, data.places, data.areas].some((source) => source.status === "no-signal") ? (
        <div className="banner warn">Alguns dados do itinerário não chegaram. A mostrar o último resultado bom, se existir.</div>
      ) : null}
      {data.places.hasMore || data.areas.hasMore ? (
        <div className="banner warn">Há mais linhas do que o bloco consegue ler.</div>
      ) : null}

      <div className="head">
        <div>
          <h1>{trip?.title || "Itinerário"}</h1>
          <div className="muted">{formatRangePt(trip?.start ?? null, trip?.end ?? null)}</div>
        </div>
      </div>

      <div className="filters">
        {FILTERS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={filter === entry.id}
            onClick={() => setFilter(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {data.places.status === "loading" || data.trip.status === "loading" ? (
        <div className="empty">A carregar o itinerário…</div>
      ) : data.places.status === "no-signal" && data.places.rows.length === 0 ? (
        <div className="empty">Sem sinal dos locais a visitar.</div>
      ) : (
        <div className="board">
          {columns.map((column) => (
            <section
              key={column.key}
              className={`column${over === column.key ? " over" : ""}`}
              onDragOver={(event) => {
                event.preventDefault()
                setOver(column.key)
              }}
              onDragLeave={() => setOver((current) => (current === column.key ? null : current))}
              onDrop={(event) => {
                event.preventDefault()
                const id = event.dataTransfer.getData("text/plain")
                setOver(null)
                if (id) onMove?.(id, column.day)
              }}
            >
              <h2>{column.day ? formatDayPt(column.day) : "Por agendar"}</h2>
              {column.places.length === 0 ? (
                <div className="empty">
                  {column.key === UNSCHEDULED ? "Nada por agendar." : "Sem locais neste dia."}
                </div>
              ) : (
                column.places.map((place) => (
                  <Place
                    key={place.id}
                    place={place}
                    area={place.areaIds.map((id) => areas.get(id)).filter(Boolean).join(", ")}
                    days={days.map((entry) => entry.day!).filter(Boolean)}
                    onMove={onMove}
                    onVisit={onVisit}
                  />
                ))
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function Place({
  place,
  area,
  days,
  onMove,
  onVisit,
}: {
  place: PlaceCard
  area: string
  days: string[]
  onMove?: (id: string, day: string | null) => void
  onVisit?: (id: string, visited: boolean) => void
}) {
  const time = timeLabel(place.dateStart)
  return (
    <article
      className="card"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", place.id)
        event.dataTransfer.effectAllowed = "move"
      }}
    >
      <h3>{place.name || "Local"}</h3>
      <div className="meta">
        {place.category ? <span className="pill">{place.category}</span> : null}
        {place.status ? <span className="pill">{place.status}</span> : null}
        {time ? <span className="pill">{time}</span> : null}
        {area ? <span className="pill">{area}</span> : null}
        {place.transport ? <span className="pill">{place.transport}</span> : null}
        {place.cost ? <span className="pill">{formatEuro(place.cost)}</span> : null}
      </div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={place.visited}
            onChange={(event) => onVisit?.(place.id, event.target.checked)}
          />
          Visitado
        </label>
        <select
          aria-label={`Dia de ${place.name}`}
          value={place.dateStart?.slice(0, 10) && days.includes(place.dateStart.slice(0, 10))
            ? place.dateStart.slice(0, 10)
            : ""}
          onChange={(event) => onMove?.(place.id, event.target.value || null)}
        >
          <option value="">Por agendar</option>
          {days.map((day) => (
            <option key={day} value={day}>
              {formatDayPt(day)}
            </option>
          ))}
        </select>
      </div>
    </article>
  )
}
