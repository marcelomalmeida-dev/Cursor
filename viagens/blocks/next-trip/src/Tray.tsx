import { useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import { Cover } from "./Cover.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { DayTargets, dragPlace, focusPlace } from "./places.tsx"
import { nameParts } from "./text.ts"

/** Places with no day, right above the days so the drag is short. Dropping one here takes its day away. */
export function Tray({
  places,
  days,
  routes,
  removed,
  onMove,
  onUndo,
  actions,
}: {
  places: TripPlace[]
  days: string[]
  routes: boolean
  /** The place that has just lost its day, which can still go back. */
  removed: TripPlace | null
  onMove: (id: string, day: string | null) => void
  onUndo: () => void
  actions: Actions
}) {
  const [movingId, setMovingId] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const moving = places.find((place) => place.id === movingId)
  if (!places.length && !removed) return null
  return (
    <section
      className={`tray${over ? " over" : ""}`}
      aria-labelledby="loose-title"
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        const id = event.dataTransfer.getData("text/plain")
        if (id && !places.some((place) => place.id === id)) onMove(id, null)
      }}
    >
      <div className="tray-head">
        <h2 id="loose-title">Por agendar</h2>
        <p className="tray-undo" role="status">
          {removed ? (
            <>
              {nameParts(removed.name || "Local sem nome").main} ficou sem dia.{" "}
              <button type="button" className="missing" onClick={onUndo}>
                Anular
              </button>
            </>
          ) : null}
        </p>
      </div>
      <div className="tray-row">
        {places.map((place) => {
          const { main, detail } = nameParts(place.name || "Local sem nome")
          const route = routes ? directionsUrl(place) : null
          const day = ymd(place.dateStart)
          return (
            <div key={place.id} className={`chip${place.visited ? " visited" : ""}`} data-place={place.id} {...dragPlace(place.id)}>
              <Cover size="thumb" sources={coverList(place.image)} spot={spotOf(place)} />
              <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
                {main}
                {day || detail ? <span className="place-detail">{day ? formatDayPt(day) : detail}</span> : null}
              </button>
              {route ? (
                <button
                  type="button"
                  className="route"
                  aria-label={`Direções para ${place.name}`}
                  title="Direções"
                  onClick={() => actions.directions(route)}
                >
                  <Icon name="route" />
                </button>
              ) : null}
              {days.length ? (
                <button
                  type="button"
                  className="route"
                  aria-label={`Escolher o dia: ${place.name}`}
                  title="Escolher o dia"
                  aria-expanded={place === moving}
                  onClick={() => setMovingId(place === moving ? null : place.id)}
                >
                  <Icon name="move" />
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
      {moving ? (
        <DayTargets
          place={moving}
          days={days}
          onPick={(day) => {
            setMovingId(null)
            onMove(moving.id, day)
            focusPlace(moving.id)
          }}
        />
      ) : null}
    </section>
  )
}
