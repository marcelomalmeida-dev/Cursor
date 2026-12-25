import { useMemo } from "react"
import { formatRangePt, todayYmd } from "../../../shared/dates.ts"
import { dayPlans } from "../../../shared/dayPlan.ts"
import { normId } from "../../../shared/ids.ts"
import {
  costSummary,
  ideaList,
  leadOf,
  pickTrip,
  splitTrips,
  tripGaps,
  type Trip,
  type Wish,
} from "../../../shared/nextTrip.ts"
import type { SourceState } from "../../../shared/signal.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import { tripStatus } from "../../../shared/tripStatus.ts"
import { Days, Fold } from "./Days.tsx"
import { Ideas, Past } from "./Extras.tsx"
import { Missing } from "./Missing.tsx"
import type { Actions, NextTripData } from "./model.ts"
import { Costs, StayLine, Stays, Transports, TripMap } from "./Side.tsx"
import { plural } from "./text.ts"

type Props = {
  theme: "light" | "dark"
  contrast?: string
  data: NextTripData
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

export function App({ theme, contrast, data, chosenId, onChoose, actions, notice, today = todayYmd() }: Props) {
  const split = useMemo(() => splitTrips(data.trips.rows, today), [data.trips.rows, today])
  const trip = pickTrip(split, data.containingId, chosenId)
  const planned = useMemo(() => [...split.upcoming, ...split.past], [split])
  const ideas = useMemo(
    () => ideaList(split.undated, data.wishes.rows, planned),
    [split.undated, data.wishes.rows, planned],
  )
  const tabs = trip && !split.upcoming.includes(trip) ? [trip, ...split.upcoming] : split.upcoming

  return (
    <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
      <header className="mast">
        <Symbol />
        <p className="tool">Viagens</p>
        {tabs.length > 1 ? (
          <nav className="strip" aria-label="Viagens">
            {tabs.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-current={entry === trip ? "page" : undefined}
                onClick={() => onChoose(entry.id)}
              >
                {entry.title || "Viagem"}
              </button>
            ))}
          </nav>
        ) : null}
      </header>

      <p className={`notice${notice?.bad ? " bad" : ""}`} role="status">
        {notice?.text ?? ""}
      </p>

      {silent(data.trips) ? (
        <p className="banner">As viagens não chegaram. Recarrega a página para tentar outra vez.</p>
      ) : data.trips.status === "loading" ? (
        <p className="empty">A carregar as viagens…</p>
      ) : trip ? (
        <TripView
          key={trip.id}
          trip={trip}
          data={data}
          wish={
            data.wishes.rows.find((entry) => entry.tripIds.some((id) => normId(id) === normId(trip.id))) ?? null
          }
          today={today}
          actions={actions}
        />
      ) : (
        <div className="none">
          <h1>Nenhuma viagem marcada</h1>
          <p className="when">Põe datas num destino e ele aparece aqui.</p>
        </div>
      )}

      {data.trips.status !== "loading" && !silent(data.trips) ? (
        <div className="drawers">
          <Ideas ideas={ideas} noSignal={silent(data.wishes)} open={!trip} actions={actions} />
          <Past
            trips={split.past}
            places={data.allPlaces}
            onChoose={(id) => {
              onChoose(id)
              document.querySelector(".mast")?.scrollIntoView({ block: "start" })
            }}
            actions={actions}
          />
        </div>
      ) : null}
    </div>
  )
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
  const shared = { tripDays, known, today, actions }
  const hint =
    places.status === "ready" && places.rows.length === 0 && tripDays.length > 0 && lead !== "done"
      ? "Ainda sem locais nesta viagem. Podes juntar os primeiros em qualquer dia."
      : null
  const dayByDay =
    plan.days.length || plan.loose.length ? (
      <Days title="Dia a dia" days={plan.days} loose={plan.loose} hint={hint} {...shared} />
    ) : null
  const now = plan.days.find((day) => day.day === today)
  const before = plan.days.filter((day) => day.day < today)
  const after = plan.days.filter((day) => day.day > today)

  return (
    <>
      <div className="head">
        <p className="kicker">
          {formatRangePt(trip.start, trip.end)}
          {trip.start ? ` ${trip.start.slice(0, 4)}` : ""}
        </p>
        <h1>{trip.title || "Viagem"}</h1>
        <div className="head-line">
          <p className={`countdown ${status.phase}`}>{status.label}</p>
          {bookingsKnown && (gaps.length > 0 || lead !== "done") ? (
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

      {warnings.length ? <p className="banner">{warnings.join(" ")}</p> : null}

      {loading ? (
        <p className="empty">A carregar a viagem…</p>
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
