import { useMemo, useState } from "react"
import { formatDayPt } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import { filterYear, yearsOf, type MapPlace } from "../../../shared/placesMap.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import type { SourceState } from "../../../shared/signal.ts"

export type MapData = {
  places: SourceState<MapPlace>
  trips: SourceState<{ id: string; name: string }>
}

type Props = {
  theme: "light" | "dark"
  contrast?: string
  data: MapData
  initialYear?: string
  initialId?: string | null
}

function noSignal(data: MapData): boolean {
  return data.places.status === "no-signal" || data.trips.status === "no-signal"
}

export function App({ theme, contrast, data, initialYear = "todos", initialId = null }: Props) {
  const years = yearsOf(data.places.rows)
  const [year, setYear] = useState(initialYear)
  const [selectedId, setSelectedId] = useState<string | null>(initialId)
  const visible = useMemo(() => filterYear(data.places.rows, year), [data.places.rows, year])
  const selected = visible.find((place) => place.id === selectedId) ?? null
  const visited = visible.filter((place) => place.visited).length
  const missing = visible.filter((place) => place.lat === null || place.lon === null)

  return (
    <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
      <div className="mast">
        <Symbol />
        <p className="tool">Locais</p>
      </div>
      <h1>Mapa dos locais</h1>
      <p className="when">Todos os sítios, incluindo os anos anteriores.</p>

      {data.places.status === "loading" ? <p className="empty">A carregar os locais.</p> : null}
      {noSignal(data) ? (
        <p className="banner">Sem sinal. Os locais mostrados são os últimos que chegaram.</p>
      ) : null}
      {data.places.hasMore ? (
        <p className="banner">A lista passou o limite de 999. Faltam locais no mapa.</p>
      ) : null}

      <div className="filters" role="group" aria-label="Ano">
        <button type="button" aria-pressed={year === "todos"} onClick={() => setYear("todos")}>
          Todos
        </button>
        {years.map((entry) => (
          <button
            key={entry}
            type="button"
            aria-pressed={year === entry}
            onClick={() => {
              setYear(entry)
              setSelectedId(null)
            }}
          >
            {entry}
          </button>
        ))}
      </div>

      <p className="now">
        <strong>{visible.length}</strong>
        <span className="now-label">
          {visible.length === 1 ? "local" : "locais"}
          {visited ? ` · ${visited} visitados` : ""}
        </span>
      </p>

      <MapView
        places={visible}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
      />

      {selected ? (
        <article className="preview">
          {selected.image ? (
            <img src={selected.image} alt="" />
          ) : (
            <div className="preview-empty">Sem imagem</div>
          )}
          <div>
            <p className="kicker">{selected.trip || "Sem viagem"}</p>
            <h2>{selected.name}</h2>
            <p className="place-meta">
              {[selected.category, selected.date ? formatDayPt(selected.date) : null, selected.address]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="state">
              <span className={`led${selected.visited ? " on" : ""}`} />
              {selected.visited ? "Visitado" : "Por visitar"}
            </p>
          </div>
        </article>
      ) : (
        <p className="empty">Escolhe um pino para ver a imagem.</p>
      )}

      <div className="rail" aria-label="Imagens dos locais">
        {visible.map((place) => (
          <button
            key={place.id}
            type="button"
            className={`shot${place.id === selectedId ? " selected" : ""}`}
            aria-pressed={place.id === selectedId}
            onClick={() => setSelectedId(place.id)}
          >
            {place.image ? <img src={place.image} alt="" /> : <span className="shot-empty">{place.name}</span>}
            {place.image ? <span>{place.name}</span> : null}
          </button>
        ))}
      </div>

      {missing.length ? (
        <p className="empty">
          {missing.length === 1 ? "1 local sem coordenadas." : `${missing.length} locais sem coordenadas.`}
        </p>
      ) : null}
    </div>
  )
}
