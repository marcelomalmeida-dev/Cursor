import { useMemo, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { MapView } from "../../../shared/MapView.tsx"
import type { CostSummary, Trip } from "../../../shared/nextTrip.ts"
import type { MapPlace } from "../../../shared/placesMap.ts"
import { Cover } from "./Cover.tsx"
import { PeoplePicker } from "./forms.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { euro } from "./text.ts"

/** `costs` is null when a source did not arrive: a partial sum would read as the real one. */
export function Costs({ trip, costs, actions }: { trip: Trip; costs: CostSummary | null; actions: Actions }) {
  const [listing, setListing] = useState(false)
  const total = costs?.total ?? 0
  const missing = costs?.missing ?? []
  const share = (part: number) => ({ width: `${total ? (part / total) * 100 : 0}%` })
  return (
    <section className="costs-panel" aria-labelledby="costs-title">
      <h2 id="costs-title" className="sr-only">
        Custos
      </h2>
      {costs && (total > 0 || missing.length > 0) ? (
        <div className="money">
          <p className="money-total">
            {total > 0 ? euro(total) : null}
            {total > 0 && costs.perPerson !== null && trip.people !== 1 ? <span>{euro(costs.perPerson)} por pessoa</span> : null}
            {missing.length ? (
              <button
                type="button"
                className="missing"
                aria-expanded={listing}
                aria-controls="missing-list"
                onClick={() => setListing(!listing)}
              >
                {missing.length} sem preço
              </button>
            ) : null}
          </p>
          {listing && missing.length ? (
            <ul id="missing-list" className="missing-list">
              {missing.map((row) => (
                <li key={row.id}>
                  <button type="button" className="link" onClick={() => actions.open(row.kind, row.id)}>
                    {row.name || (row.kind === "stay" ? "Estadia" : "Transporte")}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {total > 0 ? (
            <div className="money-bar" aria-hidden="true">
              <span className="transport" style={share(costs.parts.transport)} />
              <span className="stay" style={share(costs.parts.stay)} />
              <span className="places" style={share(costs.parts.places)} />
            </div>
          ) : null}
          <ul className="money-key">
            {(
              [
                ["transport", "Transporte", costs.parts.transport],
                ["stay", "Estadia", costs.parts.stay],
                ["places", "Locais", costs.parts.places],
              ] as const
            )
              .filter(([, , value]) => value > 0)
              .map(([key, name, value]) => (
                <li key={key}>
                  <span className={`swatch ${key}`} aria-hidden="true" />
                  {name} {euro(value)}
                </li>
              ))}
            {costs.left > 0 ? <li className="owed">{euro(costs.left)} por pagar</li> : null}
          </ul>
        </div>
      ) : null}
      <div>
        <p className="people-title">Pessoas</p>
        <PeoplePicker value={trip.people} setPeople={actions.setPeople} />
      </div>
    </section>
  )
}

/** The place behind the chosen pin, on top of the map so nothing below moves. */
export function Picked({ place, actions }: { place: MapPlace; actions: Actions }) {
  return (
    <div className="picked" role="status">
      <Cover size="thumb" sources={coverList(place.image)} spot={null} />
      <div>
        <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
          {place.name}
        </button>
        {place.date ? <p>{formatDayPt(place.date)}</p> : null}
      </div>
    </div>
  )
}

export function TripMap({ trip, places, actions }: { trip: Trip; places: TripPlace[]; actions: Actions }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const pinned = useMemo<MapPlace[]>(
    () =>
      places
        .filter((place) => spotOf(place))
        .map((place) => ({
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
  const selected = pinned.find((place) => place.id === selectedId) ?? null
  const fallback = spotOf(trip)
  if (!pinned.length && !fallback) return null
  return (
    <section className="trip-map" aria-label="Mapa">
      <MapView
        key={trip.id}
        places={pinned}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        wheelZoom={false}
        fallback={fallback}
        maxFitZoom={14}
      />
      {selected ? <Picked place={selected} actions={actions} /> : null}
    </section>
  )
}
