import { Fragment, useRef, useState } from "react"
import { cuisinesOf, type PlaceKind, type Seen } from "../../../shared/placeKinds.ts"
import { PlaceCard } from "./Board.tsx"
import { Undo, type PlaceChanges } from "./changes.tsx"
import { PlaceForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions, TripPlace } from "./model.ts"
import { useSteady } from "./steady.ts"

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

const SEEN: Array<{ value: Seen; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "unseen", label: "Por ver" },
  { value: "seen", label: "Vistos" },
]

/** What narrows the places on screen: their cuisine, when they have one, and whether they were seen. */
export function Filters({
  kind,
  cuisine,
  onCuisine,
  seen,
  onSeen,
}: {
  kind: PlaceKind<TripPlace> | null
  cuisine: string | null
  onCuisine: (cuisine: string | null) => void
  seen: Seen
  onSeen: (seen: Seen) => void
}) {
  const cuisines = kind ? cuisinesOf(kind.places) : []
  return (
    <div className="place-filters">
      <div className="cuisines" role="group" aria-label="Visitado">
        {SEEN.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={seen === value} onClick={() => onSeen(value)}>
            {label}
          </button>
        ))}
      </div>
      {cuisines.length ? (
        <div className="cuisines" role="group" aria-label="Cozinha">
          {[null, ...cuisines].map((name) => (
            <button key={name ?? ""} type="button" aria-pressed={cuisine === name} onClick={() => onCuisine(name)}>
              {name ?? "Todas"}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function KindView({
  kind,
  places,
  onAdd,
  days,
  routes,
  changes,
  actions,
}: {
  kind: PlaceKind<TripPlace>
  /** The ones the filters let through. */
  places: TripPlace[]
  /** Clears the filters that would hide a new place. */
  onAdd: () => void
  days: string[]
  routes: boolean
  changes: PlaceChanges
  actions: Actions
}) {
  const [adding, setAdding] = useState(false)
  // The message takes the spot of the archived card, so the others stay where they are.
  const [spot, setSpot] = useState(0)
  const opener = useRef<HTMLButtonElement>(null)
  const { remove } = useSteady({
    remove: (id: string) => {
      setSpot(places.findIndex((place) => place.id === id))
      void changes.remove(id)
    },
  })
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
      <div className="loose-grid kind-grid">
        {places.map((place, index) => (
          <Fragment key={place.id}>
            {index === spot ? undone : null}
            <PlaceCard
              place={place}
              days={days}
              showDay
              routes={routes}
              onRemove={remove}
              actions={actions}
            />
          </Fragment>
        ))}
        {spot >= places.length ? undone : null}
        <button
          ref={opener}
          type="button"
          className="add-place"
          aria-label={`Adicionar local em ${kind.label}`}
          title="Adicionar local"
          onClick={() => {
            onAdd()
            setAdding(true)
          }}
        >
          <Icon name="plus" />
        </button>
      </div>
    </section>
  )
}
