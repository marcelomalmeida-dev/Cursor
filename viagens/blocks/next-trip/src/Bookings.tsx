import { useId, useState, type ReactNode } from "react"
import { formatDayPt, timeLabel, ymd } from "../../../shared/dates.ts"
import type { Gap } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import type { NightBar, Ride } from "../../../shared/tripBoard.ts"
import { Icon, type IconName } from "./Icon.tsx"
import type { Actions } from "./model.ts"
import { euro, nameParts, plural, rangeShort, rideSummary } from "./text.ts"

export const TRANSPORT_ICON: Record<string, IconName> = { Voos: "plane", Comboio: "train", Carro: "car" }

type Props = {
  days: string[]
  rides: Ride[]
  /** The nights of the trip, with the stay of each or none. */
  nights: NightBar[]
  /** Stays with no date, or outside the nights of the trip. */
  otherStays: StayRow[]
  gaps: Gap[]
  actions: Actions
  onAddTransport: (day: string) => void
  onAddStay: (from: string, to: string) => void
}

/** How you get there and where you sleep, folded away so the days hold only places. */
export function Bookings({ days, rides, nights, otherStays, gaps, actions, onAddTransport, onAddStay }: Props) {
  const legs = gaps.flatMap((gap) =>
    gap.kind === "transport-out"
      ? [{ text: "Ida", day: gap.day }]
      : gap.kind === "transport-back"
        ? [{ text: "Volta", day: gap.day }]
        : [],
  )
  const booked = [...new Set(nights.flatMap((bar) => bar.stay ?? [])), ...otherStays]
  const open = nights.filter((bar) => !bar.stay)
  const openNights = open.reduce((sum, bar) => sum + bar.nights, 0)
  if (!rides.length && !legs.length && !booked.length && !open.length) return null
  return (
    <div className="bookings">
      {rides.length || legs.length ? (
        <Drawer
          icon="plane"
          title="Transporte"
          summary={rideSummary(rides, days)}
          missing={legs.length ? `Falta a ${legs.map((leg) => leg.text.toLowerCase()).join(" e a ")}` : null}
        >
          {rides.map(({ row, day, time, left }) => (
            <Line
              key={`${row.id}-${day}`}
              icon={TRANSPORT_ICON[row.kind ?? ""] ?? "plane"}
              when={day ? formatDayPt(day) : "Sem data"}
              time={time}
              name={row.name || "Transporte"}
              left={left}
              onClick={() => actions.open("transport", row.id)}
            />
          ))}
          {legs.map(({ text, day }) => (
            <Slot
              key={text}
              icon="plane"
              when={formatDayPt(day)}
              text={text}
              label={`Adicionar transporte de ${text.toLowerCase()}`}
              onClick={() => onAddTransport(day)}
            />
          ))}
        </Drawer>
      ) : null}
      {booked.length || open.length ? (
        <Drawer
          icon="bed"
          title="Estadia"
          summary={
            booked.length === 1
              ? nameParts(booked[0]!.name || "Estadia").main
              : booked.length
                ? plural(booked.length, "reserva", "reservas")
                : null
          }
          missing={openNights ? `${openNights === 1 ? "Falta" : "Faltam"} ${plural(openNights, "noite", "noites")}` : null}
        >
          {booked.map((stay) => {
            const [from, to] = [ymd(stay.checkIn), ymd(stay.checkOut)]
            const time = timeLabel(stay.checkIn)
            return (
              <Line
                key={stay.id}
                icon="bed"
                when={from ? rangeShort(from, to ?? from) : "Sem data"}
                time={time ? `Check-in ${time}` : null}
                name={stay.name || "Estadia"}
                left={Math.max(0, (stay.price ?? 0) - (stay.paid ?? 0))}
                onClick={() => actions.open("stay", stay.id)}
              />
            )
          })}
          {open.map((bar) => (
            <Slot
              key={bar.from}
              icon="bed"
              when={rangeShort(bar.from, bar.to)}
              text={plural(bar.nights, "noite", "noites")}
              label={`Adicionar estadia de ${rangeShort(bar.from, bar.to)}`}
              onClick={() => onAddStay(bar.from, bar.to)}
            />
          ))}
        </Drawer>
      ) : null}
    </div>
  )
}

function Drawer({
  icon,
  title,
  summary,
  missing,
  children,
}: {
  icon: IconName
  title: string
  summary: string | null
  /** What still has to be booked, said with the card closed too. */
  missing: string | null
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <section className="drawer">
      <button type="button" className="drawer-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon name={icon} />
        <span className="drawer-text">
          <span className="drawer-title">{title}</span>
          <span className="drawer-line">
            {summary ? <span>{summary}</span> : null}
            {missing ? <span className="owed">{missing}</span> : null}
          </span>
        </span>
        <Icon name="down" />
      </button>
      <div id={id} className="drawer-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}

function Line({
  icon,
  when,
  time,
  name,
  left,
  onClick,
}: {
  icon: IconName
  when: string
  time: string | null
  name: string
  left: number
  onClick: () => void
}) {
  const { main, detail } = nameParts(name)
  return (
    <button type="button" className="line" onClick={onClick}>
      <Icon name={icon} />
      <span className="line-when">
        {when} {time ? <span className="line-time">{time}</span> : null}
      </span>
      <span className="line-name">
        {main} {detail ? <span className="place-detail">{detail}</span> : null}
        {left > 0.004 ? <span className="line-owed">{euro(left)} por pagar</span> : null}
      </span>
    </button>
  )
}

function Slot({
  icon,
  when,
  text,
  label,
  onClick,
}: {
  icon: IconName
  when: string
  text: string
  label: string
  onClick: () => void
}) {
  return (
    <button type="button" className="line slot" aria-label={`${text}: ${label}`} onClick={onClick}>
      <Icon name={icon} />
      <span className="line-when">{when}</span>
      <span className="line-name">{text}</span>
      <Icon name="plus" />
    </button>
  )
}
