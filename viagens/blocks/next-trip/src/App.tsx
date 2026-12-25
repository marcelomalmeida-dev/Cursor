import { useEffect, useMemo, useRef } from "react"
import { coverList, spotOf } from "../../../shared/cover.ts"
import { todayYmd } from "../../../shared/dates.ts"
import { dayPlans } from "../../../shared/dayPlan.ts"
import { normId } from "../../../shared/ids.ts"
import {
  costSummary,
  leadOf,
  NEXT,
  pickTrip,
  splitTrips,
  tripGaps,
  type Trip,
  type Wish,
} from "../../../shared/nextTrip.ts"
import type { SourceState } from "../../../shared/signal.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import { wishBoard } from "../../../shared/wishlist.ts"
import { tripStatus } from "../../../shared/tripStatus.ts"
import { Cover } from "./Cover.tsx"
import { Days, Fold } from "./Days.tsx"
import { AddButton, PlanForm } from "./forms.tsx"
import { Missing } from "./Missing.tsx"
import type { Actions, NextTripData, TripRows, View } from "./model.ts"
import { Past } from "./Past.tsx"
import { Skeleton } from "./Skeleton.tsx"
import { Costs, StayLine, Stays, Transports, TripMap } from "./Side.tsx"
import { plural, rangeYear, tripLine } from "./text.ts"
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
  today?: string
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
  today = todayYmd(),
}: Props) {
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
  const wishesKnown = data.wishes.status !== "loading" && !silent(data.wishes)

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
  const openTrip = (id: string) => {
    onChoose(id)
    onView("trip")
  }

  const switching = split.upcoming.length > 1 || (trip !== null && !split.upcoming.includes(trip))
  const newTrip = (
    <AddButton text="Nova viagem">
      {(close) => (
        <PlanForm plan={(draft) => actions.plan(draft, { wishId: null, tripId: null })} onClose={close} />
      )}
    </AddButton>
  )

  const tabs: Array<{ view: View; label: string; count: number | null }> = [
    { view: "trip", label: "Próximas", count: loading ? null : split.upcoming.length },
    { view: "wishlist", label: "Wishlist", count: wishesKnown && !loading ? board.open.length : null },
    { view: "past", label: "Passadas", count: loading ? null : split.past.length },
  ]

  return (
    <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
      <header className="mast">
        <Symbol />
        <p className="tool">Viagens</p>
        <nav className="strip" aria-label="Vistas">
          {tabs.map((tab) => (
            <button
              key={tab.view}
              type="button"
              aria-current={current === tab.view ? "page" : undefined}
              onClick={() => show(tab.view)}
            >
              {tab.label}
              {tab.count === null ? null : <span className="count-word"> {tab.count}</span>}
            </button>
          ))}
        </nav>
      </header>

      <p className={`notice${notice?.bad ? " bad" : ""}`} role="status">
        {notice?.text ?? ""}
      </p>

      {silent(data.trips) ? (
        <p className="banner">As viagens não chegaram. Recarrega a página para tentar outra vez.</p>
      ) : loading ? (
        <Skeleton shape="trip" label="A carregar as viagens…" />
      ) : view === "wishlist" ? (
        <Wishlist
          board={board}
          loading={data.wishes.status === "loading"}
          noSignal={silent(data.wishes)}
          onChoose={openTrip}
          actions={actions}
        />
      ) : view === "past" ? (
        <Past trips={split.past} data={data.past} onChoose={openTrip} actions={actions} />
      ) : (
        <>
          {isPast ? (
            <button type="button" className="button quiet-button" onClick={() => show("past")}>
              Todas as passadas
            </button>
          ) : switching ? (
            <div className="trips">
              <div className="trip-tabs" role="group" aria-label="Próximas viagens">
                {split.upcoming.map((entry) => (
                  <button key={entry.id} type="button" aria-pressed={entry === trip} onClick={() => onChoose(entry.id)}>
                    <Cover
                      size="thumb"
                      sources={coverList(entry.cover, ...(entry === trip ? photosOf(data.rows) : []))}
                      spot={spotOf(entry)}
                    />
                    <span className="trip-tab-text">
                      <span className="trip-tab-name">{entry.title || "Viagem"}</span>
                      <span className="trip-tab-when">{rangeYear(entry.start, entry.end)}</span>
                    </span>
                  </button>
                ))}
              </div>
              {newTrip}
            </div>
          ) : null}
          {trip ? (
            <TripView
              key={trip.id}
              trip={trip}
              data={data}
              wish={
                data.wishes.rows.find((entry) => entry.tripIds.some((id) => normId(id) === normId(trip.id))) ??
                null
              }
              today={today}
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
          {isPast || switching ? null : <div className="trips after-section">{newTrip}</div>}
        </>
      )}
      <p className="credit">Mapas © OpenStreetMap</p>
    </div>
  )
}

function photosOf(rows: TripRows): Array<string | null> {
  return rows.places.rows.map((place) => place.image)
}

function TripView({
  trip,
  data,
  wish,
  today,
  actions,
}: {
  trip: Trip
  data: NextTripData
  wish: Wish | null
  today: string
  actions: Actions
}) {
  const { stays, transports, places } = data.rows
  const loading = [stays, transports, places].some((source) => source.status === "loading")
  const status = tripStatus(trip.start, trip.end, today)
  const lead = leadOf(trip, today)
  const bookingsKnown = !loading && !silent(stays) && !silent(transports)
  const gaps = useMemo(
    () => tripGaps({ trip, stays: stays.rows, transports: transports.rows, today }),
    [trip, stays.rows, transports.rows, today],
  )
  const known = ![stays, transports, places].some(silent)
  const costs = !known
    ? null
    : costSummary({
        stays: stays.rows,
        transports: transports.rows,
        places: places.rows,
        people: trip.people,
      })
  const plan = useMemo(
    () => dayPlans({ trip, places: places.rows, stays: stays.rows, transports: transports.rows }),
    [trip, places.rows, stays.rows, transports.rows],
  )
  const tripDays = plan.days.map((day) => day.day)
  const warnings = [
    silent(stays) ? "As estadias não chegaram." : null,
    silent(transports) ? "Os transportes não chegaram." : null,
    silent(places) ? "Os locais não chegaram." : null,
    [stays, transports, places].some((source) => source.status === "no-signal" && source.total > 0)
      ? "A mostrar os últimos dados que chegaram."
      : null,
    [stays, transports, places].some((source) => source.hasMore) ? "Há mais linhas do que o bloco consegue ler." : null,
  ].filter(Boolean)

  const missing = bookingsKnown ? (
    <Missing trip={trip} gaps={gaps} stays={stays.rows} transports={transports.rows} wish={wish} actions={actions} />
  ) : null
  const photos = useMemo(
    () => new Map(places.rows.flatMap((place) => (place.image ? [[place.id, place.image] as const] : []))),
    [places.rows],
  )
  const shared = { tripDays, today, photos, areas: data.areas, actions }
  const dayByDay =
    plan.days.length || plan.loose.length ? (
      <Days title="Dia a dia" days={plan.days} loose={plan.loose} {...shared} />
    ) : null
  const now = plan.days.find((day) => day.day === today)
  const before = plan.days.filter((day) => day.day < today)
  const after = plan.days.filter((day) => day.day > today)

  return (
    <>
      <div className="head trip-head">
        {/* Waits for the photos of the places, so the map does not flash first. */}
        <Cover
          size="hero"
          sources={coverList(trip.cover, ...photosOf(data.rows))}
          spot={places.status === "loading" ? null : spotOf(trip)}
        />
        <div className="hero-text">
          <h1>{trip.title || "Viagem"}</h1>
          <p className="when">{tripLine(trip)}</p>
          <div className="head-line">
            {trip.start ? <p className={`countdown ${status.phase}`}>{status.label}</p> : null}
            {bookingsKnown && lead !== "missing" && (gaps.length > 0 || lead !== "done") ? (
              gaps.length ? (
                <button
                  type="button"
                  className="link state"
                  onClick={() => document.getElementById("missing-title")?.scrollIntoView({ block: "start" })}
                >
                  <span className="led act" aria-hidden="true" />
                  {plural(gaps.length, "coisa por tratar", "coisas por tratar")}
                </button>
              ) : (
                <p className="state">
                  <span className="led on" aria-hidden="true" />
                  Tudo tratado
                </p>
              )
            ) : null}
          </div>
        </div>
      </div>

      {warnings.length ? <p className="banner">{warnings.join(" ")}</p> : null}

      {loading ? (
        <Skeleton shape="days" label="A carregar a viagem…" />
      ) : (
        <div className="layout">
          <div className="main">
            {lead === "today" ? (
              <>
                {now ? (
                  <>
                    <Days title="Hoje" days={[now]} {...shared} />
                    {now.night ? (
                      <section className="section" aria-labelledby="tonight-title">
                        <h2 id="tonight-title">Esta noite</h2>
                        <ul className="plain">
                          <StayLine stay={now.night} actions={actions} />
                        </ul>
                      </section>
                    ) : null}
                  </>
                ) : null}
                {gaps.length ? missing : null}
                {after.length || plan.loose.length ? (
                  <Days title="Próximos dias" days={after} loose={plan.loose} {...shared} />
                ) : null}
                {before.length ? (
                  <Fold label={plural(before.length, "dia que já passou", "dias que já passaram")}>
                    <Days title="Dias anteriores" days={before} {...shared} />
                  </Fold>
                ) : null}
              </>
            ) : lead === "missing" ? (
              <>
                {missing}
                {dayByDay}
              </>
            ) : (
              <>
                {dayByDay}
                {lead === "days" || gaps.length ? missing : null}
              </>
            )}
          </div>
          <div className="side">
            <Costs trip={trip} costs={costs} actions={actions} />
            {stays.rows.length ? <Stays trip={trip} stays={stays.rows} actions={actions} /> : null}
            {transports.rows.length ? <Transports trip={trip} transports={transports.rows} actions={actions} /> : null}
            <TripMap trip={trip} places={places.rows} known={!silent(places)} actions={actions} />
          </div>
        </div>
      )}
    </>
  )
}
