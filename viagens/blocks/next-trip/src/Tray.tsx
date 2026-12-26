import { useId, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import { Cover } from "./Cover.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { DayTargets, dragPlace, focusPlace, KindTag } from "./places.tsx"
import { nameParts, plural } from "./text.ts"

/** The place that has just lost its day or been deleted, as it was before. */
export type LastChange = { place: TripPlace; deleted: boolean; problem: string | null }

/** Places with no day, in a card like the bookings, open or closed. Dropping a place on it takes its day away. */
export function Tray({
  places,
  days,
  routes,
  last,
  onMove,
  onRemove,
  onUndo,
  actions,
}: {
  places: TripPlace[]
  days: string[]
  routes: boolean
  last: LastChange | null
  onMove: (id: string, day: string | null) => void
  onRemove: (id: string) => void
  onUndo: () => void
  actions: Actions
}) {
  const [open, setOpen] = useState(false)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const id = useId()
  const moving = places.find((place) => place.id === movingId)
  if (!places.length && !last && !days.length) return null
  return (
    <section
      className={`drawer tray${over ? " over" : ""}`}
      aria-label="Por agendar"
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
        const dropped = event.dataTransfer.getData("text/plain")
        if (dropped && !places.some((place) => place.id === dropped)) onMove(dropped, null)
      }}
    >
      <button
        type="button"
        className="drawer-head"
        aria-expanded={open && places.length > 0}
        aria-controls={id}
        disabled={!places.length}
        onClick={() => setOpen(!open)}
      >
        <Icon name="inbox" />
        <span className="drawer-text">
          <span className="drawer-title">Por agendar</span>
          <span className="drawer-line">{places.length ? plural(places.length, "local", "locais") : "Nenhum local"}</span>
        </span>
        {places.length ? <Icon name="down" /> : null}
      </button>
      <p className="tray-undo" role="status">
        {last ? (
          last.problem ? (
            <span className="owed">{last.problem}</span>
          ) : (
            <>
              {last.deleted
                ? `Apagaste ${nameParts(last.place.name || "Local sem nome").main}.`
                : `${nameParts(last.place.name || "Local sem nome").main} ficou sem dia.`}{" "}
              <button type="button" className="missing" onClick={onUndo}>
                Anular
              </button>
            </>
          )
        ) : null}
      </p>
      <div id={id} className="drawer-body" hidden={!open || !places.length}>
        <div className="tray-grid">
          {places.map((place) => {
            const { main, detail } = nameParts(place.name || "Local sem nome")
            const route = routes ? directionsUrl(place) : null
            const day = ymd(place.dateStart)
            return (
              <div key={place.id} className={`chip${place.visited ? " visited" : ""}`} data-place={place.id} {...dragPlace(place.id)}>
                <Cover size="thumb" sources={coverList(place.image)} spot={spotOf(place)} />
                <div className="chip-text">
                  <button type="button" className="link" title={place.name} onClick={() => actions.open("place", place.id)}>
                    {main}
                  </button>
                  {day || detail ? <span className="place-detail">{day ? formatDayPt(day) : detail}</span> : null}
                  <KindTag category={place.category} />
                </div>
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
                <button
                  type="button"
                  className="route"
                  aria-label={`Apagar ${place.name}`}
                  title="Apagar"
                  onClick={() => onRemove(place.id)}
                >
                  <Icon name="trash" />
                </button>
                {place === moving ? (
                  <DayTargets
                    place={moving}
                    days={days}
                    onPick={(target) => {
                      setMovingId(null)
                      onMove(moving.id, target)
                      focusPlace(moving.id)
                    }}
                  />
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
