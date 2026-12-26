import { useEffect, useMemo, useRef, useState } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { eachDay, ymd } from "../../../shared/dates.ts"
import {
  costSummary,
  NEXT,
  pickTrip,
  splitTrips,
  tripGaps,
  type Trip,
} from "../../../shared/nextTrip.ts"
import type { SourceState } from "../../../shared/signal.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import { wishBoard } from "../../../shared/wishlist.ts"
import { tripStatus } from "../../../shared/tripStatus.ts"
import { nearbyFood, todayPlan } from "../../../shared/today.ts"
import { bySeen, placeKinds, type Seen } from "../../../shared/placeKinds.ts"
import { Board } from "./Board.tsx"
import { Costs } from "./Costs.tsx"
import { usePlaceChanges } from "./changes.tsx"
import { Cover } from "./Cover.tsx"
import { DarkContext } from "./dark.ts"
import { PlanForm } from "./forms.tsx"
import { Icon, type IconName } from "./Icon.tsx"
import type { Actions, NextTripData, TripRows, View } from "./model.ts"
import { COSTS, DAYS, Filters, KindSwitch, KindView, TODAY } from "./Kinds.tsx"
import { Past } from "./Past.tsx"
import { focusPlace } from "./places.tsx"
import { Skeleton } from "./Skeleton.tsx"
import { useSteady } from "./steady.ts"
import { TripMap } from "./Side.tsx"
import { rangeYear } from "./text.ts"
import { Today } from "./Today.tsx"
import { Wishlist } from "./Wishlist.tsx"

type Props = {
  theme: "light" | "dark"
  contrast?: string
  data: NextTripData
  view: View
  onView: (view: View) => void
  chosenId: string | null
  onChoose: (id: string) => void
  actions: Actions
  notice?: { text: string; bad: boolean } | null
  /** The clock on the reader's device, as 2027-05-07T10:30. */
  now: string
}

/** Nothing arrived and nothing is remembered: we cannot say whether rows exist. */
function silent(source: SourceState<unknown>): boolean {
  return source.status === "no-signal" && source.total === 0
}

export function App({
  theme,
  contrast,
  data,
  view,
  onView,
  chosenId,
  onChoose,
  actions,
  notice,
  now,
}: Props) {
  const today = now.slice(0, 10)
  const split = useMemo(() => splitTrips(data.trips.rows, today), [data.trips.rows, today])
  const trip = pickTrip(split, data.containingId, chosenId)
  const board = useMemo(
    () =>
      wishBoard({
        undated: split.undated,
        wishes: data.wishes.rows,
        planned: [...split.upcoming, ...split.past],
        today,
      }),
    [split, data.wishes.rows, today],
  )
  const loading = data.trips.status === "loading"
  const isPast = trip !== null && split.past.includes(trip)
  const current: View = view === "trip" && isPast ? "past" : view

  // Opening another trip or view removes the button that was pressed. The new title takes the focus.
  const place = loading ? null : `${view}:${trip?.id}`
  const lastPlace = useRef(place)
  useEffect(() => {
    const before = lastPlace.current
    lastPlace.current = place
    if (before === null || before === place) return
    if (!document.hasFocus() || document.activeElement !== document.body) return
    document.querySelector(".mast")?.scrollIntoView({ block: "start" })
    const title = document.querySelector("h1")
    title?.setAttribute("tabindex", "-1")
    title?.focus({ preventScroll: true })
  }, [place])

  const show = (next: View) => {
    // Asking for the next trips leaves a past or undated one that was open.
    if (next === "trip" && !(trip && split.upcoming.includes(trip))) onChoose(NEXT)
    onView(next)
  }
  const [planning, setPlanning] = useState(false)
  /** The next trip as it first opens, whatever was chosen before. */
  const [visit, setVisit] = useState(0)
  const goHome = () => {
    onChoose(NEXT)
    onView("trip")
    setPlanning(false)
    setVisit(visit + 1)
  }
  const openTrip = (id: string) => {
    onChoose(id)
    onView("trip")
  }

  // Asked for while the skeleton shows, so the titles do not change width when they appear.
  useEffect(() => {
    for (const weight of [600, 700]) void document.fonts.load(`${weight} 21px Archivo`)
  }, [])

  // With one trip there is nothing to choose, and its name and dates are already in the title.
  const choices = split.upcoming.length === 1 && split.upcoming[0] === trip ? [] : split.upcoming

  const tabs: Array<{ view: View; label: string; icon: IconName }> = [
    { view: "trip", label: "Próximas", icon: "suitcase" },
    { view: "wishlist", label: "Wishlist", icon: "heart" },
    { view: "past", label: "Passadas", icon: "past" },
  ]

  return (
    <DarkContext.Provider value={theme === "dark"}>
      <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
        <header className="mast">
          <button type="button" className="home" onClick={goHome}>
            <Symbol size={24} />
            Viagens
          </button>
          <nav className="sections" aria-label="Vistas">
            {tabs.map((tab) => (
              <button
                key={tab.view}
                type="button"
                aria-current={current === tab.view ? "page" : undefined}
                onClick={() => show(tab.view)}
              >
                <Icon name={tab.icon} />
                {tab.label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            className="button new-trip"
            aria-expanded={planning}
            onClick={() => setPlanning(!planning)}
          >
            <Icon name="plus" />
            Nova viagem
          </button>
        </header>

        <p className={`notice${notice?.bad ? " bad" : ""}`} role="status">
          {notice?.text ?? ""}
        </p>

        {planning ? (
          <div className="board-form">
            <PlanForm
              plan={(draft) => actions.plan(draft, { wishId: null, tripId: null })}
              onClose={() => {
                setPlanning(false)
                window.setTimeout(() => {
                  if (document.activeElement === document.body) {
                    document.querySelector<HTMLElement>(".new-trip")?.focus()
                  }
                })
              }}
            />
          </div>
        ) : null}

        {silent(data.trips) ? (
          <p className="banner">As viagens não chegaram. Recarrega a página para tentar outra vez.</p>
        ) : loading ? (
          <Skeleton shape="trip" label="A carregar as viagens…" />
        ) : view === "wishlist" ? (
          <Wishlist
            board={board}
            loading={data.wishes.status === "loading"}
            noSignal={silent(data.wishes)}
            actions={actions}
          />
        ) : view === "past" ? (
          <Past trips={split.past} data={data.past} onChoose={openTrip} />
        ) : (
          <>
            {isPast ? (
              <button type="button" className="button quiet-button back" onClick={() => show("past")}>
                <Icon name="back" />
                Todas as passadas
              </button>
            ) : choices.length ? (
              <div className="trip-tabs" role="group" aria-label="Próximas viagens">
                {choices.map((entry) => (
                  <button key={entry.id} type="button" aria-pressed={entry === trip} onClick={() => onChoose(entry.id)}>
                    <Cover
                      size="thumb"
                      sources={coverList(entry.cover, ...(entry === trip ? photosOf(data.rows) : []))}
                      spot={spotOf(entry)}
                    />
                    <span>
                      <span className="trip-tab-name">{entry.title || "Viagem"}</span>
                      <span className="trip-tab-when">{rangeYear(entry.start, entry.end)}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {trip ? (
              <TripView
                key={`${trip.id} ${visit}`}
                trip={trip}
                data={data}
                now={now}
                actions={actions}
              />
            ) : (
              <div className="head">
                <h1>Nenhuma viagem marcada</h1>
                <div className="inline-actions">
                  <button type="button" className="button primary" onClick={() => show("wishlist")}>
                    Ver a Wishlist
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {/* A full map carries its own credit. */}
        {view === "wishlist" ? <p className="credit">Mapas © OpenStreetMap</p> : null}
      </div>
    </DarkContext.Provider>
  )
}

function photosOf(rows: TripRows): Array<string | null> {
  return rows.places.rows.map((place) => place.image)
}

function TripView({
  trip,
  data,
  now,
  actions: tripActions,
}: {
  trip: Trip
  data: NextTripData
  now: string
  actions: Actions
}) {
  const { stays, transports, places } = data.rows
  const [seen, setSeen] = useState<Seen>("all")
  const actions = useSteady<Actions>({
    ...tripActions,
    visit: (id, visited) => {
      tripActions.visit(id, visited)
      // With a filter on, the card leaves the screen and would take the focus with it.
      if (seen !== "all") focusPlace(id)
    },
  })
  const changes = usePlaceChanges(places.rows, actions)
  const today = now.slice(0, 10)
  const [chosen, setChosen] = useState<string | null>(null)
  const [cuisine, setCuisine] = useState<string | null>(null)
  const kinds = useMemo(() => placeKinds(places.rows), [places.rows])
  // The last place of a type can be moved elsewhere while its view is open; the days are always there.
  const kind = kinds.find((entry) => entry.value === chosen) ?? null
  const plan = useMemo(
    () => todayPlan({ trip, stays: stays.rows, transports: transports.rows, places: places.rows, now }),
    [trip, stays.rows, transports.rows, places.rows, now],
  )
  // The trip opens on today when there is one. Days outside the trip fall back to the board.
  const current = kind ? kind.value : chosen === COSTS ? COSTS : plan && chosen !== DAYS ? TODAY : DAYS
  const dayPlaces = useMemo(() => {
    const ids = new Set([plan?.next, ...(plan?.rest ?? [])].map((item) => item?.id))
    return places.rows.filter((place) => ids.has(place.id))
  }, [plan, places.rows])
  const days = useMemo(() => {
    const start = ymd(trip.start)
    return start ? eachDay(start, ymd(trip.end) ?? start) : []
  }, [trip.start, trip.end])
  const choose = (view: string) => {
    setChosen(view)
    setCuisine(null)
  }
  const shown = useMemo(() => bySeen(places.rows, seen), [places.rows, seen])
  const inKind = bySeen(kind?.places ?? [], seen).filter((place) => !cuisine || place.cuisines.includes(cuisine))
  const onMap = [current === TODAY ? dayPlaces : inKind, current === DAYS ? shown : [], places.rows].find((list) => list.some(spotOf)) ?? []
  const sources = [stays, transports, places]
  const loading = sources.some((source) => source.status === "loading")
  const status = tripStatus(trip.start, trip.end, today)
  /** From the day before departure to the last day. */
  const travelling = status.phase === "ongoing" || status.daysUntil === 1
  const known = !sources.some(silent)
  const gaps = useMemo(
    () => tripGaps({ trip, stays: stays.rows, transports: transports.rows, today }),
    [trip, stays.rows, transports.rows, today],
  )
  const costs = known
    ? costSummary({ stays: stays.rows, transports: transports.rows, places: places.rows, people: trip.people,
        expenses: data.expenses.rows,
        over: status.phase === "past",
      })
    : null
  const warnings = [
    silent(stays) ? "As estadias não chegaram." : null,
    silent(transports) ? "Os transportes não chegaram." : null,
    silent(places) ? "Os locais não chegaram." : null,
    sources.some((source) => source.status === "no-signal" && source.total > 0)
      ? "A mostrar os últimos dados que chegaram."
      : null,
    sources.some((source) => source.hasMore) ? "Há mais linhas do que o bloco consegue ler." : null,
  ].filter(Boolean)
  // While the places load, the page keeps the shape of the skeleton.
  const hasMap = loading || spotOf(trip) !== null || places.rows.some((place) => spotOf(place) !== null)

  return (
    <div className={`trip${hasMap ? "" : " no-map"}${(loading ? travelling : plan) ? " live" : ""}`}>
      <div className="trip-hero">
        {/* Waits for the photos of the places, so the map does not flash first. */}
        <Cover
          size="hero"
          sources={coverList(trip.cover, ...photosOf(data.rows))}
          spot={places.status === "loading" ? null : spotOf(trip)}
        />
      </div>
      <div className="trip-title">
        <div>
          <h1>{trip.title || "Viagem"}</h1>
          {trip.start ? <p>{rangeYear(trip.start, trip.end)}</p> : null}
        </div>
        {/* A past trip is under Passadas, which says it. */}
        {status.phase === "past" ? null : trip.start ? (
          <p className={`countdown ${status.phase}`}>{status.label}</p>
        ) : (
          <button type="button" className="button" onClick={() => actions.open("trip", trip.id)}>
            Pôr datas
          </button>
        )}
      </div>
      {loading ? (
        <Skeleton shape="days" label="A carregar a viagem…" />
      ) : (
        <>
          <TripMap trip={trip} places={onMap} actions={actions} />
          <div className="trip-main">
            {warnings.length ? <p className="banner">{warnings.join(" ")}</p> : null}
            <KindSwitch
              today={plan ? (status.phase === "future" ? "Amanhã" : "Hoje") : null}
              kinds={kinds}
              current={current}
              onChoose={choose}
            />
            {kind || current === DAYS ? (
              <Filters kind={kind} cuisine={cuisine} onCuisine={setCuisine} seen={seen} onSeen={setSeen} />
            ) : null}
            {kind ? (
              <KindView
                key={kind.value}
                kind={kind}
                places={inKind}
                onAdd={() => {
                  setCuisine(null)
                  if (seen === "seen") setSeen("all")
                }}
                days={days}
                routes={travelling}
                changes={changes}
                actions={actions}
              />
            ) : current === COSTS ? (
              <Costs trip={trip} costs={costs} expenses={data.expenses.status} actions={actions} />
            ) : plan && current === TODAY ? (
              <Today
                plan={plan}
                places={places.rows}
                food={nearbyFood(places.rows, dayPlaces)}
                days={days}
                today={today}
                changes={changes}
                actions={actions}
              />
            ) : (
              <Board
                trip={trip}
                gaps={gaps}
                bookingsKnown={!silent(stays) && !silent(transports)}
                stays={stays.rows}
                transports={transports.rows}
                places={shown}
                onAdd={() => {
                  if (seen === "seen") setSeen("all")
                }}
                today={today}
                routes={travelling}
                changes={changes}
                actions={actions}
              />
            )}
          </div>
        </>
      )}
      {hasMap ? null : <p className="credit">Mapas © OpenStreetMap</p>}
    </div>
  )
}
