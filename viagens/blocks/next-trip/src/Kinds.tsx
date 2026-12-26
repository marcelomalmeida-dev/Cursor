import { useMemo, useRef, useState } from "react"
import { eachDay, ymd } from "../../../shared/dates.ts"
import type { Trip } from "../../../shared/nextTrip.ts"
import type { PlaceKind } from "../../../shared/placeKinds.ts"
import { PlaceCard } from "./Board.tsx"
import { PlaceForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"

/** The days, or the places of one type. */
export function KindSwitch({
  kinds,
  current,
  onChoose,
}: {
  kinds: PlaceKind<TripPlace>[]
  current: string | null
  onChoose: (kind: string | null) => void
}) {
  // With no types filled in there is nothing to tell apart.
  if (!kinds.some((kind) => kind.value)) return null
  return (
    <div className="kinds" role="group" aria-label="Ver a viagem por">
      <button type="button" aria-pressed={current === null} onClick={() => onChoose(null)}>
        Dias
      </button>
      {kinds.map((kind) => (
        <button
          key={kind.value}
          type="button"
          aria-pressed={current === kind.value}
          onClick={() => onChoose(kind.value)}
        >
          {kind.label} <span className="kind-count">{kind.places.length}</span>
        </button>
      ))}
    </div>
  )
}

export function KindView({
  trip,
  kind,
  today,
  actions,
}: {
  trip: Trip
  kind: PlaceKind<TripPlace>
  today: string
  actions: Actions
}) {
  const [adding, setAdding] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const days = useMemo(() => {
    const start = ymd(trip.start)
    return start ? eachDay(start, ymd(trip.end) ?? start) : []
  }, [trip.start, trip.end])
  const close = () => {
    setAdding(false)
    window.setTimeout(() => opener.current?.focus())
  }
  return (
    <section aria-labelledby="kind-title">
      <h2 id="kind-title" className="sr-only">
        {kind.label}
      </h2>
      {adding ? (
        <div className="board-form">
          <PlaceForm day="" category={kind.value} create={actions.create} onClose={close} />
        </div>
      ) : null}
      <div className="loose-grid kind-grid">
        {kind.places.map((place) => (
          <PlaceCard key={place.id} place={place} days={days} showDay today={today} actions={actions} />
        ))}
        <button
          ref={opener}
          type="button"
          className="add-place"
          aria-label={`Adicionar local em ${kind.label}`}
          title="Adicionar local"
          onClick={() => setAdding(true)}
        >
          <Icon name="plus" />
        </button>
      </div>
    </section>
  )
}
