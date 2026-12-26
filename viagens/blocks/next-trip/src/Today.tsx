import { useEffect, useMemo, useRef, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { eachDay, formatDayPt, ymd } from "../../../shared/dates.ts"
import { dayPlans, type DayItem } from "../../../shared/dayPlan.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import type { Trip } from "../../../shared/nextTrip.ts"
import { dayAgenda, nearbyFood, openingDay, type AgendaEntry } from "../../../shared/today.ts"
import { tripStatus } from "../../../shared/tripStatus.ts"
import { PlaceCard } from "./Board.tsx"
import { TRANSPORT_ICON } from "./Bookings.tsx"
import { Undo, usePlaceChanges } from "./changes.tsx"
import { Cover } from "./Cover.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace, TripRows } from "./model.ts"
import { VisitTick } from "./places.tsx"
import { TripMap } from "./Side.tsx"
import { Skeleton } from "./Skeleton.tsx"
import { nameParts } from "./text.ts"

/** Everything one day of the trip has, in order: journeys, check-ins and places. It opens on today. */
export function Today({
  trip,
  rows,
  now,
  onTrip,
  actions,
}: {
  trip: Trip
  rows: TripRows
  /** The reader's clock, as 2027-05-07T10:30. */
  now: string
  onTrip: () => void
  actions: Actions
}) {
  const { stays, transports, places } = rows
  const today = now.slice(0, 10)
  const days = useMemo(() => {
    const start = ymd(trip.start)
    return start ? eachDay(start, ymd(trip.end) ?? start) : []
  }, [trip.start, trip.end])
  const [chosen, setChosen] = useState<string | null>(null)
  const day = chosen && days.includes(chosen) ? chosen : openingDay(days, today)
  const plan = useMemo(
    () =>
      dayPlans({ trip, places: places.rows, stays: stays.rows, transports: transports.rows }).days.find(
        (entry) => entry.day === day,
      ),
    [trip, places.rows, stays.rows, transports.rows, day],
  )
  const changes = usePlaceChanges(places.rows, actions)
  const entries = plan ? dayAgenda(plan, now) : []
  const ids = new Set(entries.map(({ item }) => item.id))
  const ofDay = places.rows.filter((place) => ids.has(place.id))
  const food = nearbyFood(places.rows, ofDay)
  // On the day of the check-in, the list already says where.
  const bed = plan?.night && !ids.has(plan.night.id) ? plan.night : null
  const status = tripStatus(trip.start, trip.end, today)
  const sources = [stays, transports, places]
  const loading = sources.some((source) => source.status === "loading")

  // On a phone the days are one line to swipe, and the open one may be past its edge.
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const [row, open] = [strip.current, strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]')]
    if (row && open) row.scrollLeft = open.offsetLeft - row.offsetLeft - 20
  }, [])

  return (
    <div className="today-view">
      <div className="trip-title">
        <div>
          <h1>Hoje</h1>
          <p>
            {status.phase === "ongoing" ? null : "Nada marcado. Próxima viagem: "}
            <button type="button" className="link" onClick={onTrip}>
              {trip.title || "Viagem"}
            </button>
          </p>
        </div>
        <p className={`countdown ${status.phase}`}>{status.label}</p>
      </div>
      {days.length > 1 ? (
        <div ref={strip} className="kinds" role="group" aria-label="Dia">
          {days.map((entry) => (
            <button key={entry} type="button" aria-pressed={entry === day} onClick={() => setChosen(entry)}>
              {entry === today ? "Hoje" : formatDayPt(entry)}
            </button>
          ))}
        </div>
      ) : null}
      {loading ? (
        <Skeleton shape="agenda" label="A carregar o dia…" />
      ) : (
        <div className="today">
          <section aria-label={day ? formatDayPt(day) : "Dia"}>
            {sources.some((source) => source.status === "no-signal") ? (
              <p className="banner">Nem tudo chegou. O dia pode estar incompleto.</p>
            ) : null}
            {entries.length ? (
              <ol className="agenda">
                {entries.map((entry) => (
                  <Line
                    key={`${entry.item.kind}-${entry.item.id}`}
                    entry={entry}
                    place={ofDay.find((place) => place.id === entry.item.id)}
                    actions={actions}
                  />
                ))}
              </ol>
            ) : (
              <p className="today-empty">Nada marcado para este dia.</p>
            )}
          </section>
          <div className="today-side">
            {ofDay.some(spotOf) ? <TripMap key={day} trip={trip} places={ofDay} actions={actions} /> : null}
            {bed ? (
              <section aria-labelledby="bed-title">
                <h2 id="bed-title">{day === today ? "Esta noite" : "Noite"}</h2>
                <button type="button" className="link today-name" onClick={() => actions.open("stay", bed.id)}>
                  {bed.name || "Estadia"}
                </button>
                {bed.address ? <p className="today-address">{bed.address}</p> : null}
                <Directions url={directionsUrl(bed)} name={bed.name} actions={actions} />
              </section>
            ) : null}
            {food.length || changes.last?.deleted ? (
              <section aria-labelledby="food-title">
                <h2 id="food-title">Comer por perto</h2>
                {changes.last?.deleted ? (
                  <p className="archived" role="status">
                    <Undo changes={changes} />
                  </p>
                ) : null}
                <div className="food">
                  {food.map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      days={days}
                      showDay
                      routes
                      onRemove={(id) => void changes.remove(id)}
                      actions={actions}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      )}
      {/* The map of the day carries its own credit. */}
      {!ofDay.some(spotOf) && food.length ? <p className="credit">Mapas © OpenStreetMap</p> : null}
    </div>
  )
}

function nameOf(item: DayItem): { main: string; detail: string | null } {
  if (item.kind === "check-in") return { main: "Check-in", detail: item.name }
  if (item.kind === "check-out") return { main: "Check-out", detail: item.name }
  return nameParts(item.name || (item.kind === "place" ? "Local sem nome" : "Transporte"))
}

function Line({
  entry: { item, state },
  place,
  actions,
}: {
  entry: AgendaEntry
  place: TripPlace | undefined
  actions: Actions
}) {
  const { main, detail } = nameOf(item)
  const url = item.kind === "transport" ? null : directionsUrl(item.kind === "place" ? (place ?? { address: null }) : item.row)
  const address = item.kind === "place" ? place?.address : item.kind === "transport" ? null : item.row.address
  return (
    <li className={state}>
      <span className="agenda-time">{item.time}</span>
      {place && (place.image || spotOf(place)) ? (
        <Cover size="thumb" sources={coverList(place.image)} spot={spotOf(place)} />
      ) : (
        <span className="cover thumb">
          <Icon name={item.kind === "transport" ? (TRANSPORT_ICON[item.row.kind ?? ""] ?? "plane") : item.kind === "place" ? "star" : "bed"} />
        </span>
      )}
      <button
        type="button"
        className="link"
        onClick={() => actions.open(item.kind === "transport" || item.kind === "place" ? item.kind : "stay", item.id)}
      >
        {state === "next" ? <span className="agenda-next">A seguir</span> : null}
        {main}
        {detail ? <span className="place-detail">{detail}</span> : null}
        {address && address !== main ? <span className="place-detail">{address}</span> : null}
      </button>
      <span className="agenda-tools">
        {place ? <VisitTick place={place} actions={actions} /> : null}
        {url ? (
          <button
            type="button"
            className="route"
            aria-label={`Direções para ${main}`}
            title="Direções"
            onClick={() => actions.directions(url)}
          >
            <Icon name="route" />
          </button>
        ) : null}
      </span>
    </li>
  )
}

function Directions({ url, name, actions }: { url: string | null; name: string; actions: Actions }) {
  if (!url) return null
  return (
    <button
      type="button"
      className="button with-icon"
      aria-label={`Direções para ${name}`}
      onClick={() => actions.directions(url)}
    >
      <Icon name="route" />
      Direções
    </button>
  )
}
