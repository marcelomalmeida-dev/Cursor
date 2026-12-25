import { useMemo, useState } from "react"
import { addDays, formatDayPt, timeLabel, ymd } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import { formatEuro, formatEuroOrDash } from "../../../shared/money.ts"
import type { CostSummary, TransportRow, Trip } from "../../../shared/nextTrip.ts"
import type { MapPlace } from "../../../shared/placesMap.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { AddButton, PeoplePicker, StayForm, TransportForm } from "./forms.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { plural, rangeShort } from "./text.ts"

/** `costs` is null when a source did not arrive: a partial sum would read as the real one. */
export function Costs({ trip, costs, actions }: { trip: Trip; costs: CostSummary | null; actions: Actions }) {
  const [split, setSplit] = useState(false)
  const [editing, setEditing] = useState(false)
  return (
    <section className="section" aria-labelledby="costs-title">
      <h2 id="costs-title">Custos</h2>
      <dl className="figures">
        <div>
          <dt>Total</dt>
          <dd>{formatEuroOrDash(costs?.total ?? null)}</dd>
        </div>
        <div>
          <dt>Por pagar</dt>
          <dd>{formatEuroOrDash(costs?.left ?? null)}</dd>
        </div>
        <div>
          <dt>Por pessoa</dt>
          <dd>{formatEuroOrDash(costs?.perPerson ?? null)}</dd>
        </div>
      </dl>
      {split && costs ? (
        <dl className="split-lines">
          <div>
            <dt>Transporte</dt>
            <dd>{formatEuro(costs.parts.transport)}</dd>
          </div>
          <div>
            <dt>Estadia</dt>
            <dd>{formatEuro(costs.parts.stay)}</dd>
          </div>
          <div>
            <dt>Locais</dt>
            <dd>{formatEuro(costs.parts.places)}</dd>
          </div>
        </dl>
      ) : null}
      <div className="inline-actions">
        {costs ? (
          <button type="button" className="button" aria-expanded={split} onClick={() => setSplit(!split)}>
            {split ? "Fechar divisão" : "Ver divisão"}
          </button>
        ) : null}
        <button type="button" className="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          {trip.people ? plural(trip.people, "pessoa", "pessoas") : "Definir pessoas"}
        </button>
      </div>
      {editing ? (
        <PeoplePicker value={trip.people} setPeople={actions.setPeople} onDone={() => setEditing(false)} />
      ) : null}
    </section>
  )
}

function stayWhen(stay: StayRow): string {
  const from = ymd(stay.checkIn)
  const to = ymd(stay.checkOut)
  if (!from) return "Sem datas"
  return to ? rangeShort(from, to) : formatDayPt(from)
}

export function StayLine({ stay, actions }: { stay: StayRow; actions: Actions }) {
  const times = [
    timeLabel(stay.checkIn) ? `check-in ${timeLabel(stay.checkIn)}` : null,
    timeLabel(stay.checkOut) ? `check-out ${timeLabel(stay.checkOut)}` : null,
  ].filter(Boolean)
  const status = stay.status === "Not started" || stay.status === "In progress" ? null : stay.status
  return (
    <li>
      <button type="button" className="link" onClick={() => actions.open("stay", stay.id)}>
        {stay.name || "Estadia"}
      </button>
      <p className="row-meta">{[stayWhen(stay), ...times].join(" · ")}</p>
      {stay.address ? <p className="row-meta">{stay.address}</p> : null}
      {status || stay.conditions ? (
        <p className="row-meta">{[status, stay.conditions].filter(Boolean).join(" · ")}</p>
      ) : null}
    </li>
  )
}

export function Stays({ trip, stays, actions }: { trip: Trip; stays: StayRow[]; actions: Actions }) {
  const start = ymd(trip.start)
  const end = ymd(trip.end) ?? start
  const ordered = [...stays].sort((a, b) => (a.checkIn ?? "9").localeCompare(b.checkIn ?? "9"))
  return (
    <section className="section" aria-labelledby="stay-title">
      <h2 id="stay-title">Estadia</h2>
      <ul className="plain">
          {ordered.map((stay) => (
            <StayLine key={stay.id} stay={stay} actions={actions} />
          ))}
      </ul>
      {start && end ? (
        <AddButton text="Adicionar estadia" className="button quiet-button">
          {(close) => (
            <StayForm
              from={start}
              to={end > start ? end : addDays(start, 1)}
              create={actions.create}
              onClose={close}
            />
          )}
        </AddButton>
      ) : null}
    </section>
  )
}

export function Transports({
  trip,
  transports,
  actions,
}: {
  trip: Trip
  transports: TransportRow[]
  actions: Actions
}) {
  const start = ymd(trip.start)
  const ordered = [...transports].sort((a, b) => (a.start ?? "9").localeCompare(b.start ?? "9"))
  return (
    <section className="section" aria-labelledby="transport-title">
      <h2 id="transport-title">Transportes</h2>
      <ul className="plain">
          {ordered.map((row) => {
            const day = ymd(row.start)
            const back = ymd(row.end)
            return (
              <li key={row.id}>
                <button type="button" className="link" onClick={() => actions.open("transport", row.id)}>
                  {row.name || "Transporte"}
                </button>
                <p className="row-meta">
                  {[
                    day ? (back && back !== day ? rangeShort(day, back) : formatDayPt(day)) : "Sem data",
                    timeLabel(row.start),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            )
          })}
      </ul>
      {start ? (
        <AddButton text="Adicionar transporte" className="button quiet-button">
          {(close) => (
            <TransportForm day={start} backDay={ymd(trip.end)} create={actions.create} onClose={close} />
          )}
        </AddButton>
      ) : null}
    </section>
  )
}

/** The place behind the chosen pin. A photo that does not load leaves no gap. */
export function Picked({ place, when, actions }: { place: MapPlace; when: string | null; actions: Actions }) {
  const [broken, setBroken] = useState<string | null>(null)
  return (
    <div className="picked" role="status">
      {place.image && place.image !== broken ? (
        <img src={place.image} alt="" onError={() => setBroken(place.image)} />
      ) : null}
      <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
        {place.name}
      </button>
      <p className="row-meta">{[when, place.address].filter(Boolean).join(" · ")}</p>
    </div>
  )
}

export function TripMap({
  trip,
  places,
  known,
  actions,
}: {
  trip: Trip
  places: TripPlace[]
  known: boolean
  actions: Actions
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const pins = useMemo<MapPlace[]>(
    () =>
      places.map((place) => ({
        id: place.id,
        name: place.name,
        trip: trip.title,
        year: null,
        date: ymd(place.dateStart),
        category: place.category,
        visited: place.visited,
        lat: place.lat,
        lon: place.lon,
        address: place.address,
        image: place.image,
      })),
    [places, trip.title],
  )
  const pinned = useMemo(() => pins.filter((place) => place.lat !== null && place.lon !== null), [pins])
  const selected = pinned.find((place) => place.id === selectedId) ?? null
  const fallback = trip.lat !== null && trip.lon !== null ? { lat: trip.lat, lon: trip.lon } : null
  if (!pinned.length && !fallback) return null
  return (
    <section className="section map-section" aria-labelledby="map-title">
      <h2 id="map-title">Mapa</h2>
      <MapView
        key={trip.id}
        places={pinned}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        wheelZoom={false}
        fallback={fallback}
        maxFitZoom={14}
      />
      {selected ? (
        <Picked place={selected} when={selected.date ? formatDayPt(selected.date) : "Por agendar"} actions={actions} />
      ) : (
        <p className="quiet">
          {pinned.length
            ? `${plural(pinned.length, "local", "locais")} desta viagem.`
            : known
              ? "Os locais aparecem aqui quando tiverem morada."
              : "Sem sinal dos locais."}
        </p>
      )}
    </section>
  )
}
