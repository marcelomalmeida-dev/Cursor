import { useId, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import { directionsUrl } from "../../../shared/directions.ts"
import { Undo, type PlaceChanges } from "./changes.tsx"
import { Cover } from "./Cover.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { dragPlace, focusPlace, KindTag, PlaceMenu, VisitTick } from "./places.tsx"
import { nameParts, plural } from "./text.ts"

/** Places with no day, in a card like the bookings, open or closed. Dropping a place on it takes its day away. */
export function Tray({
  places,
  days,
  routes,
  changes,
  actions,
}: {
  places: TripPlace[]
  days: string[]
  routes: boolean
  changes: PlaceChanges
  actions: Actions
}) {
  const [open, setOpen] = useState(false)
  const [over, setOver] = useState(false)
  const id = useId()
  if (!places.length && !changes.last && !days.length) return null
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
        if (dropped && !places.some((place) => place.id === dropped)) changes.move(dropped, null)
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
        <Undo changes={changes} />
      </p>
      <div id={id} className="drawer-body" hidden={!open || !places.length}>
        <div className="tray-grid">
          {places.map((place) => {
            const { main, detail } = nameParts(place.name || "Local sem nome")
            const route = directionsUrl(place)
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
                {routes && route ? (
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
                <VisitTick place={place} actions={actions} />
                <PlaceMenu
                  place={place}
                  days={days}
                  onOpen={() => actions.open("place", place.id)}
                  onDirections={!routes && route ? () => actions.directions(route) : undefined}
                  onPick={(target) => {
                    changes.move(place.id, target)
                    focusPlace(place.id)
                  }}
                  onArchive={() => void changes.remove(place.id)}
                />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
