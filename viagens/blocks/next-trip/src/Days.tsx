import { useState } from "react"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import type { DayItem, DayPlan } from "../../../shared/dayPlan.ts"
import type { PlaceCard } from "../../../shared/itinerary.ts"
import { formatEuro } from "../../../shared/money.ts"
import { AddButton, PlaceForm } from "./forms.tsx"
import type { Actions } from "./model.ts"
import { plural } from "./text.ts"

type Shared = { tripDays: string[]; today: string; actions: Actions }

export function Days({
  title,
  days,
  loose = [],
  tripDays,
  today,
  actions,
  hint,
}: Shared & { title: string; days: DayPlan[]; loose?: PlaceCard[]; hint?: string | null }) {
  const id = `days-${title.replace(/\W+/g, "-").toLowerCase()}`
  return (
    <section className="section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {hint ? <p className="hint">{hint}</p> : null}
      <div className="days">
        {days.map((day) => (
          <Day key={day.day} plan={day} tripDays={tripDays} today={today} actions={actions} />
        ))}
      </div>
      {loose.length ? (
        <Fold label={`${plural(loose.length, "local por agendar", "locais por agendar")}`}>
          {loose.map((place) => (
            <PlaceLine key={place.id} place={place} time={null} tripDays={tripDays} today={today} actions={actions} />
          ))}
        </Fold>
      ) : null}
    </section>
  )
}

export function Day({ plan, tripDays, today, actions }: Shared & { plan: DayPlan }) {
  const [over, setOver] = useState(false)
  const [weekday, date] = formatDayPt(plan.day).split(", ")
  const isToday = plan.day === today
  return (
    <article
      className={`day${over ? " over" : ""}${isToday ? " is-today" : ""}`}
      aria-label={formatDayPt(plan.day)}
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
        if (id) actions.move(id, plan.day)
      }}
    >
      <h3 className="day-date">
        <span>{weekday}</span> <strong>{date}</strong>
        {isToday ? <span className="today-word">Hoje</span> : null}
      </h3>
      <div className="day-body">
        {plan.items.map((item) => (
          <ItemLine key={`${item.kind}-${item.id}`} item={item} tripDays={tripDays} today={today} actions={actions} />
        ))}
        <div className="day-foot">
          {plan.items.length === 0 && plan.ideas.length === 0 ? <p className="quiet">Sem nada marcado.</p> : null}
          {plan.ideas.length ? (
            <Fold label={plural(plan.ideas.length, "ideia", "ideias")}>
              {plan.ideas.map((place) => (
                <PlaceLine key={place.id} place={place} time={null} tripDays={tripDays} today={today} actions={actions} />
              ))}
            </Fold>
          ) : null}
          <AddButton label={`Adicionar local em ${formatDayPt(plan.day)}`} text="Adicionar" className="button quiet-button">
            {(close) => <PlaceForm day={plan.day} create={actions.create} onClose={close} />}
          </AddButton>
        </div>
      </div>
    </article>
  )
}

export function Fold({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="fold">
      <summary>{label}</summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}

const ITEM_WORD = { transport: "Transporte", "check-in": "Check-in", "check-out": "Check-out" }
const KIND_WORD: Record<string, string> = { Voos: "Voo", Comboio: "Comboio", Carro: "Carro" }

function ItemLine({ item, tripDays, today, actions }: Shared & { item: DayItem }) {
  if (item.kind === "place") {
    return <PlaceLine place={item.row} time={item.time} tripDays={tripDays} today={today} actions={actions} />
  }
  const word =
    item.kind === "transport" ? (KIND_WORD[item.row.kind ?? ""] ?? ITEM_WORD.transport) : ITEM_WORD[item.kind]
  return (
    <div className="item fixed">
      <span className="time">{item.time}</span>
      <div className="item-text">
        <button
          type="button"
          className="link"
          onClick={() => actions.open(item.kind === "transport" ? "transport" : "stay", item.id)}
        >
          {item.name || word}
        </button>
        <span className="item-meta">{item.kind === "transport" && item.back ? `${word} · volta` : word}</span>
      </div>
    </div>
  )
}

export function PlaceLine({
  place,
  time,
  tripDays,
  today,
  actions,
}: Shared & { place: PlaceCard; time: string | null }) {
  const day = ymd(place.dateStart)
  const outside = day !== null && !tripDays.includes(day)
  const canVisit = place.visited || (day !== null && day <= today)
  const state = place.visited ? "Visitado" : time || outside || place.status === "Confirmado" ? place.status : null
  const meta = [
    state,
    place.category,
    place.cost ? formatEuro(place.cost) : null,
    outside ? `Fora das datas: ${formatDayPt(day)}` : null,
  ]
    .filter(Boolean)
    .join(" · ")
  return (
    <div
      className={`item${place.visited ? " visited" : ""}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", place.id)
        event.dataTransfer.effectAllowed = "move"
      }}
    >
      <span className="time">{time}</span>
      <div className="item-text">
        <button type="button" className="link" onClick={() => actions.open("place", place.id)}>
          {place.name || "Local sem nome"}
        </button>
        {meta ? <span className="item-meta">{meta}</span> : null}
      </div>
      <div className="item-tools">
        {canVisit ? (
          <label className="tick">
            <input
              type="checkbox"
              checked={place.visited}
              aria-label={`${place.name}: visitado`}
              onChange={(event) => actions.visit(place.id, event.target.checked)}
            />
          </label>
        ) : null}
        <select
          className="move"
          aria-label={`Mudar o dia de ${place.name}`}
          value=""
          onChange={(event) => {
            const value = event.target.value
            if (value) actions.move(place.id, value === "none" ? null : value)
          }}
        >
          <option value="" disabled>
            Mover
          </option>
          {tripDays
            .filter((entry) => entry !== day)
            .map((entry) => (
              <option key={entry} value={entry}>
                {formatDayPt(entry)}
              </option>
            ))}
          {day ? <option value="none">Por agendar</option> : null}
        </select>
      </div>
    </div>
  )
}
