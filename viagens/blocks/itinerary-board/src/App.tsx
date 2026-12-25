import { useMemo, useState } from "react"
import { formatDayPt, formatRangePt, timeLabel, todayYmd } from "../../../shared/dates.ts"
import {
  bucketPlaces,
  filterPlaces,
  UNSCHEDULED,
  type PlaceCard,
  type PlaceFilter,
} from "../../../shared/itinerary.ts"
import { formatEuro } from "../../../shared/money.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import type { BoardData, ScenarioId } from "./sample.ts"
import { SCENARIOS } from "./sample.ts"

type Props = {
  theme: "light" | "dark"
  contrast?: string
  data: BoardData
  today?: string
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

function dayParts(day: string): { weekday: string; rest: string } {
  const label = formatDayPt(day)
  const [weekday, rest] = label.split(", ")
  return { weekday: weekday ?? label, rest: rest ?? "" }
}

export function App({
  theme,
  contrast,
  data,
  today = todayYmd(),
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
    <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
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

      <div className="mast">
        <Symbol />
        <p className="tool">Itinerário</p>
      </div>

      {error ? <p className="banner">{error}</p> : null}
      {[data.trip, data.places, data.areas].some((source) => source.status === "no-signal") ? (
        <p className="banner">Alguns dados do itinerário não chegaram. A mostrar o último resultado bom, se existir.</p>
      ) : null}
      {data.places.hasMore || data.areas.hasMore ? (
        <p className="banner">Há mais linhas do que o bloco consegue ler.</p>
      ) : null}

      <p className="kicker">{formatRangePt(trip?.start ?? null, trip?.end ?? null)}</p>
      <h1>{trip?.title || "Itinerário"}</h1>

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
        <p className="empty">A carregar o itinerário…</p>
      ) : data.places.status === "no-signal" && data.places.rows.length === 0 ? (
        <p className="empty">Sem sinal dos locais a visitar.</p>
      ) : (
        <div className="board">
          {columns.map((column) => {
            const parts = column.day ? dayParts(column.day) : null
            const isToday = column.day === today
            return (
              <section
                key={column.key}
                className={`column${over === column.key ? " over" : ""}${isToday ? " today" : ""}`}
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
                <div className="day-head">
                  <h2>
                    {parts ? (
                      <>
                        {parts.weekday}
                        <br />
                        {parts.rest}
                      </>
                    ) : (
                      "Por agendar"
                    )}
                  </h2>
                  {isToday ? (
                    <span className="today-mark">
                      <span className="led on" aria-hidden="true" />
                      Hoje
                    </span>
                  ) : null}
                </div>
                {column.places.length === 0 ? (
                  <p className="empty">
                    {column.key === UNSCHEDULED ? "Nada por agendar." : "Sem locais neste dia."}
                  </p>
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
            )
          })}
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
  const meta = [place.category, area, place.transport, place.cost ? formatEuro(place.cost) : null]
    .filter(Boolean)
    .join(" · ")
  const confirmed = place.status === "Confirmado"
  return (
    <article
      className={`place${place.visited ? " visited" : ""}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", place.id)
        event.dataTransfer.effectAllowed = "move"
      }}
    >
      {time ? <p className="place-time">{time}</p> : null}
      <p className="place-name">{place.name || "Local"}</p>
      {meta ? <p className="place-meta">{meta}</p> : null}
      {place.status ? (
        <p className="state">
          <span className={`led${confirmed || place.visited ? " on" : ""}`} aria-hidden="true" />
          {place.status}
        </p>
      ) : null}
      <div className="place-actions">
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
          value={
            place.dateStart?.slice(0, 10) && days.includes(place.dateStart.slice(0, 10))
              ? place.dateStart.slice(0, 10)
              : ""
          }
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
