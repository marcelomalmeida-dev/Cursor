import { Fragment, useRef, useState } from "react"
import { cuisinesOf, type PlaceKind } from "../../../shared/placeKinds.ts"
import { PlaceCard } from "./Board.tsx"
import { Undo, type PlaceChanges } from "./changes.tsx"
import { PlaceForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"

export const TODAY = "hoje"
export const DAYS = "dias"
export const COSTS = "gastos"

/** Today while the trip is on, the days, what it costs, or the places of one type. */
export function KindSwitch({
  today,
  kinds,
  current,
  onChoose,
}: {
  /** What the view of today is called, when there is one. */
  today: string | null
  kinds: PlaceKind<TripPlace>[]
  current: string
  onChoose: (view: string) => void
}) {
  // With no types filled in there is nothing to tell apart.
  const shown = kinds.some((kind) => kind.value) ? kinds : []
  return (
    <div className="kinds" role="group" aria-label="Ver a viagem por">
      {today ? (
        <button type="button" aria-pressed={current === TODAY} onClick={() => onChoose(TODAY)}>
          {today}
        </button>
      ) : null}
      <button type="button" aria-pressed={current === DAYS} onClick={() => onChoose(DAYS)}>
        Dias
      </button>
      <button type="button" aria-pressed={current === COSTS} onClick={() => onChoose(COSTS)}>
        Gastos
      </button>
      {shown.map((kind) => (
        <button
          key={kind.value}
          type="button"
          aria-pressed={current === kind.value}
          onClick={() => onChoose(kind.value)}
        >
          {kind.label}
        </button>
      ))}
    </div>
  )
}

export function KindView({
  kind,
  cuisine,
  onCuisine,
  days,
  today,
  routes,
  changes,
  actions,
}: {
  kind: PlaceKind<TripPlace>
  cuisine: string | null
  onCuisine: (cuisine: string | null) => void
  days: string[]
  today: string
  routes: boolean
  changes: PlaceChanges
  actions: Actions
}) {
  const [adding, setAdding] = useState(false)
  // The message takes the spot of the archived card, so the others stay where they are.
  const [spot, setSpot] = useState(0)
  const opener = useRef<HTMLButtonElement>(null)
  const cuisines = cuisinesOf(kind.places)
  const shown = cuisine ? kind.places.filter((place) => place.cuisines.includes(cuisine)) : kind.places
  const gone = changes.last?.deleted && (changes.last.place.category ?? "") === kind.value ? changes.last : null
  const undone = gone ? (
    <p className={`archived${gone.problem ? " wide" : ""}`} role="status">
      <Undo changes={changes} />
    </p>
  ) : null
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
      {cuisines.length ? (
        <div className="cuisines" role="group" aria-label="Cozinha">
          {[null, ...cuisines].map((name) => (
            <button key={name ?? ""} type="button" aria-pressed={cuisine === name} onClick={() => onCuisine(name)}>
              {name ?? "Todas"}
            </button>
          ))}
        </div>
      ) : null}
      <div className="loose-grid kind-grid">
        {shown.map((place, index) => (
          <Fragment key={place.id}>
            {index === spot ? undone : null}
            <PlaceCard
              place={place}
              days={days}
              showDay
              today={today}
              routes={routes}
              onRemove={(id) => {
                setSpot(index)
                void changes.remove(id)
              }}
              actions={actions}
            />
          </Fragment>
        ))}
        {spot >= shown.length ? undone : null}
        <button
          ref={opener}
          type="button"
          className="add-place"
          aria-label={`Adicionar local em ${kind.label}`}
          title="Adicionar local"
          onClick={() => {
            // A new place has no cuisine yet, so a filter would hide it.
            onCuisine(null)
            setAdding(true)
          }}
        >
          <Icon name="plus" />
        </button>
      </div>
    </section>
  )
}
