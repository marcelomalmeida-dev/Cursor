import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, timeLabel, ymd } from "../../../shared/dates.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import { dayPlans } from "../../../shared/dayPlan.ts"
import type { Gap, TransportRow, Trip } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { nightBars, outsideBoard, rideList } from "../../../shared/tripBoard.ts"
import { Bookings } from "./Bookings.tsx"
import { Cover } from "./Cover.tsx"
import { PlaceForm, StayForm, TransportForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { DayTargets, dragPlace, focusPlace } from "./places.tsx"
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
  today: string
  /** The way there only helps once the trip is on. */
  routes: boolean
  actions: Actions
}

/** The trip at a glance: how you get there and where you sleep, then a column per day with what you see. */
export function Board({ trip, gaps, bookingsKnown, stays, transports, places, today, routes, actions }: Props) {
  const [adding, setAdding] = useState<Adding | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const plan = useMemo(() => dayPlans({ trip, places, stays, transports }), [trip, places, stays, transports])
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places])
  const days = plan.days.map((day) => day.day)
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

  // Taking a place off its day also clears its time, so what it had is kept until the next change.
  const [removed, setRemoved] = useState<TripPlace | null>(null)
  const move = (id: string, day: string | null) => {
    const place = byId.get(id)
    if (!place || ymd(place.dateStart) === day) return
    setRemoved(day === null ? place : null)
    actions.move(id, day)
  }
  const undo = () => {
    if (!removed) return
    actions.restore(removed.id, removed.dateStart, removed.dateEnd)
    setRemoved(null)
    focusPlace(removed.id)
  }

  const add = (next: Adding) => {
    opener.current = document.activeElement as HTMLElement | null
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
        // A write that failed puts the place back on its day by itself.
        removed={removed && byId.get(removed.id)?.dateStart == null ? removed : null}
        onMove={move}
        onUndo={undo}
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
                  if (id) move(id, day)
                }}
              >
                {[...items.flatMap((item) => (item.kind === "place" ? item.id : [])), ...ideas.map((place) => place.id)]
                  .flatMap((id) => byId.get(id) ?? [])
                  .map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      days={days}
                      today={today}
                      routes={routes}
                      onMove={move}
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

export function PlaceCard({
  place,
  days,
  showDay = false,
  today,
  routes,
  onMove,
  actions,
}: {
  place: TripPlace
  days: string[]
  /** Outside the board nothing else says which day the place is on. */
  showDay?: boolean
  today: string
  routes: boolean
  /** Set on the board, where a place can be dragged and taken off its day. */
  onMove?: (id: string, day: string | null) => void
  actions: Actions
}) {
  const [moving, setMoving] = useState(false)
  const day = ymd(place.dateStart)
  const time = timeLabel(place.dateStart)
  const outside = day !== null && !days.includes(day)
  const canVisit = place.visited || (day !== null && day <= today)
  const firm = place.visited || time !== null || place.status === "Confirmado"
  const moveTo = (target: string | null) => {
    setMoving(false)
    ;(onMove ?? actions.move)(place.id, target)
    focusPlace(place.id)
  }
  const route = routes ? directionsUrl(place) : null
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
      <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
        {when}
        {main}
        {detail ? <span className="place-detail"> {detail}</span> : null}
        {firm ? null : <span className="sr-only"> (ideia)</span>}
      </button>
      <div className="place-tools">
        {canVisit ? (
          <label className="tick">
            <input
              type="checkbox"
              checked={place.visited}
              aria-label={`${place.name}: visitado`}
              onChange={(event) => actions.visit(place.id, event.target.checked)}
            />
          </label>
        ) : null}
        {route ? (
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
        <button
          type="button"
          className="tool-button"
          aria-label={`Mudar o dia: ${place.name}`}
          title="Mudar o dia"
          aria-expanded={moving}
          onClick={() => setMoving(!moving)}
        >
          <Icon name="move" />
        </button>
        {onMove && day && !place.visited ? (
          <button
            type="button"
            className="tool-button"
            aria-label={`Tirar do dia: ${place.name}`}
            title="Tirar do dia"
            onClick={() => moveTo(null)}
          >
            <Icon name="unschedule" />
          </button>
        ) : null}
      </div>
      {moving ? <DayTargets place={place} days={days} onPick={moveTo} /> : null}
    </div>
  )
}
