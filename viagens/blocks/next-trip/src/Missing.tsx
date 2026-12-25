import { useState } from "react"
import { formatDayPt } from "../../../shared/dates.ts"
import { formatEuro } from "../../../shared/money.ts"
import { undatedTransports, type Gap, type TransportRow, type Trip, type Wish } from "../../../shared/nextTrip.ts"
import type { StayRow } from "../../../shared/stay.ts"
import { AddButton, PeoplePicker, StayForm, TransportForm } from "./forms.tsx"
import type { Actions } from "./model.ts"
import { rangeShort } from "./text.ts"

type Props = {
  trip: Trip
  gaps: Gap[]
  stays: StayRow[]
  transports: TransportRow[]
  wish: Wish | null
  actions: Actions
}

/** What still has to be sorted, each line with the way to sort it. */
export function Missing({ trip, gaps, stays, transports, wish, actions }: Props) {
  const undated = undatedTransports(transports)
  return (
    <section className="section" aria-labelledby="missing-title">
      <h2 id="missing-title" tabIndex={-1}>O que falta</h2>
      {gaps.length === 0 ? (
        <p className="all-good">
          <span className="led on" aria-hidden="true" />
          Está tudo tratado.
        </p>
      ) : (
        <ul className="rows">
          {gaps.map((gap) => (
            <li key={gap.kind === "nights" ? `nights-${gap.from}` : gap.kind} className="row">
              <span className="led act" aria-hidden="true" />
              <GapLine gap={gap} trip={trip} stays={stays} transports={transports} wish={wish} actions={actions} />
            </li>
          ))}
        </ul>
      )}
      {undated.map((row) => (
        <p key={row.id} className="note">
          <span>“{row.name || "Transporte"}” não tem data, por isso não conta para a ida nem para a volta.</span>
          <button type="button" className="button" onClick={() => actions.open("transport", row.id)}>
            Pôr data
          </button>
        </p>
      ))}
    </section>
  )
}

function GapLine({
  gap,
  trip,
  stays,
  transports,
  wish,
  actions,
}: { gap: Gap } & Omit<Props, "gaps">) {
  if (gap.kind === "transport-out" || gap.kind === "transport-back") {
    const out = gap.kind === "transport-out"
    const oneDay = !trip.end || trip.end.slice(0, 10) === trip.start?.slice(0, 10)
    const name = oneDay ? "Transporte" : out ? "Transporte de ida" : "Transporte de volta"
    return (
      <>
        <div className="row-text">
          <p className="row-name">{name}</p>
          <p className="row-meta">
            {formatDayPt(gap.day)}
            {out && wish?.flights ? ` · voos a ${formatEuro(wish.flights)} na Wishlist` : ""}
          </p>
        </div>
        <AddButton label={`Adicionar ${name.toLowerCase()}`}>
          {(close) => (
            <TransportForm
              day={gap.day}
              backDay={out && !oneDay ? trip.end?.slice(0, 10) : null}
              create={actions.create}
              onClose={close}
            />
          )}
        </AddButton>
      </>
    )
  }
  if (gap.kind === "dates") {
    return (
      <>
        <div className="row-text">
          <p className="row-name">Faltam as datas</p>
          <p className="row-meta">Com datas dá para ver o que falta e planear os dias.</p>
        </div>
        <button type="button" className="button" onClick={() => actions.open("trip", trip.id)}>
          Pôr datas
        </button>
      </>
    )
  }
  if (gap.kind === "nights") {
    return (
      <>
        <div className="row-text">
          <p className="row-name">
            {gap.nights === 1 ? "1 noite sem estadia" : `${gap.nights} noites sem estadia`}
          </p>
          <p className="row-meta">{rangeShort(gap.from, gap.to)}</p>
        </div>
        <AddButton label={`Adicionar estadia de ${rangeShort(gap.from, gap.to)}`}>
          {(close) => <StayForm from={gap.from} to={gap.to} create={actions.create} onClose={close} />}
        </AddButton>
      </>
    )
  }
  if (gap.kind === "people") {
    return (
      <>
        <div className="row-text">
          <p className="row-name">Quantas pessoas vão</p>
          <p className="row-meta">Serve para o custo por pessoa.</p>
        </div>
        <PeoplePicker value={trip.people} setPeople={actions.setPeople} />
      </>
    )
  }
  return <PayLine amount={gap.amount} stays={stays} transports={transports} actions={actions} />
}

function PayLine({
  amount,
  stays,
  transports,
  actions,
}: {
  amount: number
  stays: StayRow[]
  transports: TransportRow[]
  actions: Actions
}) {
  const [open, setOpen] = useState(false)
  const owed = [
    ...transports.map((row) => ({ kind: "transport" as const, id: row.id, name: row.name, left: (row.cost ?? 0) - (row.paid ?? 0) })),
    ...stays.map((row) => ({ kind: "stay" as const, id: row.id, name: row.name, left: (row.price ?? 0) - (row.paid ?? 0) })),
  ].filter((row) => row.left > 0.004)
  return (
    <>
      <div className="row-text">
        <p className="row-name">{formatEuro(amount)} por pagar</p>
        <p className="row-meta">{owed.length === 1 ? owed[0]!.name : `${owed.length} reservas`}</p>
      </div>
      <button type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Fechar" : "Ver"}
      </button>
      {open ? (
        <ul className="owed">
          {owed.map((row) => (
            <li key={row.id}>
              <button type="button" className="link" onClick={() => actions.open(row.kind, row.id)}>
                {row.name}
              </button>
              <span className="figure">{formatEuro(row.left)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
