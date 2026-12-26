import { useRef } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { addDays, formatDayPt } from "../../../shared/dates.ts"
import type { DayItem } from "../../../shared/dayPlan.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import type { TodayPlan } from "../../../shared/today.ts"
import { PlaceCard } from "./Board.tsx"
import { TRANSPORT_ICON } from "./Bookings.tsx"
import { Undo, type PlaceChanges } from "./changes.tsx"
import { Cover } from "./Cover.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { nameParts } from "./text.ts"

type Props = {
  plan: TodayPlan
  places: TripPlace[]
  /** Places to eat near what the day has. */
  food: TripPlace[]
  days: string[]
  today: string
  changes: PlaceChanges
  actions: Actions
}

/** During the trip: what is next, the rest of the day and where to sleep. Nothing else. */
export function Today({ plan, places, food, days, today, changes, actions }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const { day, next, rest, bed } = plan
  const placeOf = (item: DayItem) => (item.kind === "place" ? places.find((place) => place.id === item.id) : undefined)
  // A place that was visited leaves this view, and takes the focus with it.
  const leaving: Actions = {
    ...actions,
    visit: (id, visited) => {
      actions.visit(id, visited)
      title.current?.focus()
    },
  }
  const heading = !next ? "Hoje" : day === today ? "A seguir" : day === addDays(today, 1) ? `Amanhã, ${formatDayPt(day).split(", ")[1]}` : formatDayPt(day)
  return (
    <div className="today">
      <section aria-labelledby="today-title">
        <h2 id="today-title" ref={title} tabIndex={-1}>
          {heading}
        </h2>
        {next ? (
          <Next
            key={next.id}
            item={next}
            place={placeOf(next)}
            canVisit={day === today}
            actions={actions}
            onVisited={() => title.current?.focus()}
          />
        ) : (
          <p className="today-empty">Nada marcado.</p>
        )}
        {rest.length ? (
          <ol className="rest">
            {rest.map((item) => (
              <Later key={`${item.kind}-${item.id}`} item={item} place={placeOf(item)} actions={actions} />
            ))}
          </ol>
        ) : null}
      </section>
      <div className="today-side">
        {bed ? (
          <section aria-labelledby="bed-title">
            <h2 id="bed-title">{days.includes(today) ? "Esta noite" : "Primeira noite"}</h2>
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
                <PlaceCard key={place.id} place={place} days={days} showDay routes onRemove={(id) => void changes.remove(id)} actions={leaving} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}

function open(item: DayItem, actions: Actions) {
  actions.open(item.kind === "transport" || item.kind === "place" ? item.kind : "stay", item.id)
}

function nameOf(item: DayItem): { main: string; detail: string | null } {
  if (item.kind === "check-in") return { main: "Check-in", detail: item.name }
  if (item.kind === "check-out") return { main: "Check-out", detail: item.name }
  return nameParts(item.name || (item.kind === "place" ? "Local sem nome" : "Transporte"))
}

function routeTo(item: DayItem, place: TripPlace | undefined): string | null {
  if (item.kind === "transport") return null
  return directionsUrl(item.kind === "place" ? (place ?? { address: null }) : item.row)
}

function Next({
  item,
  place,
  canVisit,
  actions,
  onVisited,
}: {
  item: DayItem
  place: TripPlace | undefined
  canVisit: boolean
  actions: Actions
  onVisited: () => void
}) {
  const { main, detail } = nameOf(item)
  const address = place?.address
  return (
    <div className="next">
      {place && (place.image || spotOf(place)) ? (
        <Cover size="card" sources={coverList(place.image)} spot={spotOf(place)} />
      ) : null}
      <div>
        {item.time ? (
          <p className="next-time">
            {item.kind === "transport" ? <Icon name={TRANSPORT_ICON[item.row.kind ?? ""] ?? "plane"} /> : null}
            {item.time}
          </p>
        ) : null}
        <button type="button" className="link today-name" onClick={() => open(item, actions)}>
          {main}
        </button>
        {detail ? <p className="today-address">{detail}</p> : null}
        {address ? <p className="today-address">{address}</p> : null}
        <div className="inline-actions">
          <Directions url={routeTo(item, place)} name={main} actions={actions} primary />
          {place && canVisit ? (
            <button
              type="button"
              className="button"
              onClick={() => {
                actions.visit(place.id, true)
                onVisited()
              }}
            >
              Já visitei
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function Later({ item, place, actions }: { item: DayItem; place: TripPlace | undefined; actions: Actions }) {
  const { main, detail } = nameOf(item)
  const url = routeTo(item, place)
  return (
    <li>
      <span className="rest-time">{item.time}</span>
      <button type="button" className="link" onClick={() => open(item, actions)}>
        {main}
        {detail ? <span className="place-detail">{detail}</span> : null}
      </button>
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
    </li>
  )
}

function Directions({
  url,
  name,
  actions,
  primary = false,
}: {
  url: string | null
  name: string
  actions: Actions
  primary?: boolean
}) {
  if (!url) return null
  return (
    <button
      type="button"
      className={`button with-icon${primary ? " primary" : ""}`}
      aria-label={`Direções para ${name}`}
      onClick={() => actions.directions(url)}
    >
      <Icon name="route" />
      Direções
    </button>
  )
}
