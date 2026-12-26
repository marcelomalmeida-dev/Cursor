import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, timeLabel, ymd } from "../../../shared/dates.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import { dayPlans } from "../../../shared/dayPlan.ts"
import type { Gap, TransportRow, Trip } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { nightBars, outsideBoard, rideList } from "../../../shared/tripBoard.ts"
import { Bookings } from "./Bookings.tsx"
import type { PlaceChanges } from "./changes.tsx"
import { Cover } from "./Cover.tsx"
import { PlaceForm, StayForm, TransportForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { dragPlace, focusPlace, KindTag, PlaceMenu, VisitTick } from "./places.tsx"
import { nameParts } from "./text.ts"
import { Tray } from "./Tray.tsx"

type Adding =
  | { kind: "place"; day: string }
  | { kind: "stay"; from: string; to: string }
  | { kind: "transport"; day: string; backDay: string | null }

type Props = {
  trip: Trip
  gaps: Gap[]
  /** False when the bookings did not arrive, so an empty night proves nothing. */
  bookingsKnown: boolean
  stays: StayRow[]
  transports: TransportRow[]
  places: TripPlace[]
  /** Clears the filter that would hide a new place. */
  onAdd: () => void
  today: string
  /** The way there only helps once the trip is on. */
  routes: boolean
  changes: PlaceChanges
  actions: Actions
}

/** The trip at a glance: how you get there and where you sleep, then a column per day with what you see. */
export function Board({ trip, gaps, bookingsKnown, stays, transports, places, onAdd, today, routes, changes, actions }: Props) {
  const [adding, setAdding] = useState<Adding | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const plan = useMemo(() => dayPlans({ trip, places, stays, transports }), [trip, places, stays, transports])
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places])
  // The same list until a day changes, whatever happens to the places.
  const dayKey = plan.days.map((day) => day.day).join()
  const days = useMemo(() => (dayKey ? dayKey.split(",") : []), [dayKey])
  const args = { days, stays, today }
  const nights = nightBars(args).filter((bar) => bar.stay || bookingsKnown)
  const outside = outsideBoard({ ...args, transports })
  const loose = plan.loose.flatMap((place) => byId.get(place.id) ?? [])

  // During the trip the board opens on today.
  const todayIndex = days.indexOf(today)
  useEffect(() => {
    const board = scroller.current
    const column = board?.querySelector<HTMLElement>(".is-today")
    if (board && column) board.scrollLeft = column.offsetLeft - parseFloat(getComputedStyle(board).paddingLeft)
  }, [trip.id, todayIndex])

  const add = (next: Adding) => {
    opener.current = document.activeElement as HTMLElement | null
    if (next.kind === "place") onAdd()
    setAdding(next)
  }
  const close = () => {
    setAdding(null)
    window.setTimeout(() => {
      const target = opener.current?.isConnected ? opener.current : document.getElementById("board-title")
      target?.focus()
    })
  }

  return (
    <section className="board-section" aria-labelledby="board-title">
      <h2 id="board-title" className="sr-only" tabIndex={-1}>
        Dia a dia
      </h2>
      {adding ? (
        <div className="board-form">
          {adding.kind === "place" ? (
            <PlaceForm key={adding.day} day={adding.day} create={actions.create} onClose={close} />
          ) : adding.kind === "stay" ? (
            <StayForm key={adding.from} from={adding.from} to={adding.to} create={actions.create} onClose={close} />
          ) : (
            <TransportForm
              key={adding.day}
              day={adding.day}
              backDay={adding.backDay}
              create={actions.create}
              onClose={close}
            />
          )}
        </div>
      ) : null}

      <Bookings
        days={days}
        rides={rideList({ days: plan.days, outside: outside.transports })}
        nights={nights}
        otherStays={outside.stays}
        gaps={bookingsKnown ? gaps : []}
        actions={actions}
        onAddTransport={(day) =>
          add({
            kind: "transport",
            day,
            backDay: day === days[0] && days.length > 1 ? days[days.length - 1]! : null,
          })
        }
        onAddStay={(from, to) => add({ kind: "stay", from, to })}
      />

      <Tray
        places={loose}
        days={days}
        routes={routes}
        changes={changes}
        actions={actions}
      />

      {days.length ? (
        <div className="board" ref={scroller} tabIndex={0} role="group" aria-label="Dias da viagem">
          <div className="board-grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(var(--day), 1fr))` }}>
            {plan.days.map(({ day }, index) => {
              const [weekday, date] = formatDayPt(day).split(", ")
              return (
                <h3 key={day} className={`day-head${day === today ? " is-today" : ""}`} style={{ gridColumn: index + 1 }}>
                  <span>{day === today ? "Hoje" : weekday}</span> {date}
                </h3>
              )
            })}

            {plan.days.map(({ day, items, ideas }, index) => (
              <article
                key={day}
                className={`day-places${over === day ? " over" : ""}`}
                aria-label={formatDayPt(day)}
                style={{ gridColumn: index + 1 }}
                onDragOver={(event) => {
                  event.preventDefault()
                  setOver(day)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setOver(null)
                  const id = event.dataTransfer.getData("text/plain")
                  if (id) changes.move(id, day)
                }}
              >
                {[...items.flatMap((item) => (item.kind === "place" ? item.id : [])), ...ideas.map((place) => place.id)]
                  .flatMap((id) => byId.get(id) ?? [])
                  .map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      days={days}
                      routes={routes}
                      onMove={changes.move}
                      onRemove={changes.remove}
                      actions={actions}
                    />
                  ))}
                <button
                  type="button"
                  className="add-place"
                  aria-label={`Adicionar local em ${formatDayPt(day)}`}
                  title="Adicionar local"
                  onClick={() => add({ kind: "place", day })}
                >
                  <Icon name="plus" />
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : null}

    </section>
  )
}

/** Drawn again only when something about it changes: a trip can have dozens. */
export const PlaceCard = memo(function PlaceCard({
  place,
  days,
  showDay = false,
  routes,
  onMove,
  onRemove,
  actions,
}: {
  place: TripPlace
  days: string[]
  /** Outside the board nothing else says which day the place is on. */
  showDay?: boolean
  routes: boolean
  /** Set on the board, where a place can be dragged and taken off its day. */
  onMove?: (id: string, day: string | null) => void
  onRemove?: (id: string) => unknown
  actions: Actions
}) {
  const day = ymd(place.dateStart)
  const time = timeLabel(place.dateStart)
  const outside = day !== null && !days.includes(day)
  const firm = place.visited || time !== null || place.status === "Confirmado"
  const moveTo = (target: string | null) => {
    ;(onMove ?? actions.move)(place.id, target)
    focusPlace(place.id)
  }
  const route = directionsUrl(place)
  const { main, detail } = nameParts(place.name || "Local sem nome")
  let when: ReactNode = null
  if (day && (outside || showDay)) {
    when = <span className={`place-when${showDay ? " own-line" : ""}`}>{[formatDayPt(day), showDay ? time : null].filter(Boolean).join(" às ")}</span>
  }
  else if (time) when = <span className="place-when">{time}</span>
  return (
    <div
      className={`place${place.visited ? " visited" : ""}`}
      data-place={place.id}
      {...(onMove ? dragPlace(place.id) : {})}
    >
      <Cover size="place" sources={coverList(place.image)} spot={spotOf(place)} />
      {/* A view of one type has already said what its places are. */}
      {showDay ? null : <KindTag category={place.category} />}
      <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
        {when}
        {main}
        {detail ? <span className="place-detail"> {detail}</span> : null}
        {firm ? null : <span className="sr-only"> (ideia)</span>}
      </button>
      <div className="place-tools">
        <VisitTick place={place} actions={actions} />
        {routes && route ? (
          <button
            type="button"
            className="tool-button"
            aria-label={`Direções para ${place.name}`}
            title="Direções"
            onClick={() => actions.directions(route)}
          >
            <Icon name="route" />
          </button>
        ) : null}
        <PlaceMenu
          place={place}
          days={days}
          drag={Boolean(onMove)}
          onOpen={() => actions.open("place", place.id)}
          onDirections={!routes && route ? () => actions.directions(route) : undefined}
          onPick={moveTo}
          onArchive={onRemove && (() => onRemove(place.id))}
        />
      </div>
    </div>
  )
})
