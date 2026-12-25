import { useState } from "react"
import { formatDayPt, ymd } from "../../../shared/dates.ts"
import type { DayItem, DayPlan } from "../../../shared/dayPlan.ts"
import type { PlaceCard } from "../../../shared/itinerary.ts"
import { AddButton, PlaceForm } from "./forms.tsx"
import type { Actions } from "./model.ts"
import { euro } from "./text.ts"

type Shared = { photos: ReadonlyMap<string, string>; tripDays: string[]; today: string; areas: ReadonlyMap<string, string>; actions: Actions }

export function Days({
  title,
  days,
  loose = [],
  ...shared
}: Shared & { title: string; days: DayPlan[]; loose?: PlaceCard[] }) {
  const id = `days-${title.replace(/\W+/g, "-").toLowerCase()}`
  return (
    <section className="section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div>
        {days.map((day) => (
          <Day key={day.day} plan={day} {...shared} />
        ))}
      </div>
      {loose.length ? (
        <div className="loose">
          <h3 className="loose-title">Por agendar</h3>
          {loose.map((place) => (
            <PlaceLine key={place.id} place={place} time={null} {...shared} />
          ))}
        </div>
      ) : null}
    </section>
  )
}

export function Day({ plan, ...shared }: Shared & { plan: DayPlan }) {
  const { today, actions } = shared
  const [over, setOver] = useState(false)
  const [weekday, date] = formatDayPt(plan.day).split(", ")
  const isToday = plan.day === today
  return (
    <article
      className={`day${over ? " over" : ""}${plan.items.length || plan.ideas.length ? "" : " free"}`}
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
          <ItemLine key={`${item.kind}-${item.id}`} item={item} {...shared} />
        ))}
        {plan.ideas.length ? (
          <div role="group" aria-label="Ideias">
            <p className="ideas-title">Ideias</p>
            {plan.ideas.map((place) => (
              <PlaceLine key={place.id} place={place} time={null} {...shared} />
            ))}
          </div>
        ) : null}
      </div>
      <div className="day-add">
        <AddButton label={`Adicionar local em ${formatDayPt(plan.day)}`} text="Adicionar" className="button quiet-button">
          {(close) => <PlaceForm day={plan.day} create={actions.create} onClose={close} />}
        </AddButton>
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
const LEG_WORD = { out: "", back: " · volta", arrival: " · chegada" }
const KIND_WORD: Record<string, string> = { Voos: "Voo", Comboio: "Comboio", Carro: "Carro" }

function ItemLine({ item, ...shared }: Shared & { item: DayItem }) {
  const { actions } = shared
  if (item.kind === "place") {
    return <PlaceLine place={item.row} time={item.time} {...shared} />
  }
  const word =
    item.kind === "transport"
      ? `${KIND_WORD[item.row.kind ?? ""] ?? ITEM_WORD.transport}${LEG_WORD[item.leg]}`
      : ITEM_WORD[item.kind]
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
        <span className="item-meta">{word}</span>
      </div>
    </div>
  )
}

/** Follows a moved place to its new day, or to the closed days that now hide it. */
function focusPlace(id: string) {
  const line = document.querySelector(`[data-place="${CSS.escape(id)}"]`)
  const fold = line?.closest("details:not([open])")
  const target = fold ? fold.querySelector("summary") : line?.querySelector("button")
  target?.focus()
}

export function PlaceLine({
  place,
  time,
  tripDays,
  today,
  areas,
  photos,
  actions,
}: Shared & { place: PlaceCard; time: string | null }) {
  const [moving, setMoving] = useState(false)
  const [broken, setBroken] = useState<string | null>(null)
  const photo = photos.get(place.id)
  const moveTo = (target: string | null) => {
    setMoving(false)
    actions.move(place.id, target)
    window.setTimeout(() => focusPlace(place.id))
  }
  const day = ymd(place.dateStart)
  const outside = day !== null && !tripDays.includes(day)
  const canVisit = place.visited || (day !== null && day <= today)
  const state = place.visited ? "Visitado" : (time || outside) && place.status !== "Confirmado" ? place.status : null
  const meta = [
    state,
    place.category,
    ...place.areaIds.map((id) => areas.get(id)),
    place.cost ? euro(place.cost) : null,
    outside ? `Fora das datas: ${formatDayPt(day)}` : null,
  ]
    .filter(Boolean)
    .join(" · ")
  return (
    <div
      className={`item${place.visited ? " visited" : ""}`}
      data-place={place.id}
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
      {photo && photo !== broken ? (
        <img className="item-photo" src={photo} alt="" loading="lazy" draggable={false} onError={() => setBroken(photo)} />
      ) : null}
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
        <button
          type="button"
          className="button icon-button"
          aria-label={`Mudar o dia: ${place.name}`}
          title="Mudar o dia"
          aria-expanded={moving}
          onClick={() => setMoving(!moving)}
        >
          <MoveIcon />
        </button>
      </div>
      {moving ? (
        <div className="targets" role="group" aria-label={`Novo dia para ${place.name}`}>
          {tripDays
            .filter((entry) => entry !== day)
            .map((entry) => (
              <button key={entry} type="button" className="button" onClick={() => moveTo(entry)}>
                {formatDayPt(entry)}
              </button>
            ))}
          {day ? (
            <button type="button" className="button" onClick={() => moveTo(null)}>
              Por agendar
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function MoveIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
      <path d="M3 8.5h14M7 2.5v4M13 2.5v4M7.5 12.75h5m-2-2 2 2-2 2" />
    </svg>
  )
}
