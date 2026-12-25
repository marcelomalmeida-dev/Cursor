import { useRef, useState } from "react"
import { ymd } from "../../../shared/dates.ts"
import { WISH_STATES, type Option, type WishBoard } from "../../../shared/wishlist.ts"
import { Cover } from "./Cover.tsx"
import { Fold } from "./Days.tsx"
import { AddButton, PlanForm, WishForm } from "./forms.tsx"
import type { Actions } from "./model.ts"
import { Skeleton } from "./Skeleton.tsx"
import { euro, plural, rangeYear } from "./text.ts"

export function Wishlist({
  board,
  loading,
  noSignal,
  onChoose,
  actions,
}: {
  board: WishBoard
  loading: boolean
  noSignal: boolean
  onChoose: (tripId: string) => void
  actions: Actions
}) {
  return (
    <>
      <div className="head title-row">
        <h1 id="open-title" tabIndex={-1}>
          Wishlist
        </h1>
        <AddButton text="Adicionar ideia">
          {(close) => <WishForm addWish={actions.addWish} onClose={close} />}
        </AddButton>
      </div>
      {noSignal ? <p className="banner">A Wishlist não respondeu. Só aparecem os destinos sem datas.</p> : null}
      {loading ? <Skeleton shape="cards" label="A carregar a Wishlist…" /> : null}
      {!loading && !noSignal && board.open.length === 0 ? <p className="quiet">Nada por decidir.</p> : null}
      <ul className="cards">
        {board.open.map((option) => (
          <OptionCard key={option.id} option={option} actions={actions} />
        ))}
      </ul>
      {board.planned.length ? (
        <section className="section after-section" aria-labelledby="planned-title">
          <h2 id="planned-title">Já marcadas</h2>
          <ul className="cards">
            {board.planned.map(({ option, trip }) => (
              <li key={option.id} className="card">
                <Cover size="card" sources={option.covers} spot={option.spot} />
                <div className="card-text">
                  <button type="button" className="link card-open" onClick={() => onChoose(trip.id)}>
                    {trip.title || option.name}
                  </button>
                  <p className="card-line">{rangeYear(trip.start, trip.end)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {board.discarded.length ? (
        <div className="after-section">
          <Fold label={plural(board.discarded.length, "descartada", "descartadas")}>
            <ul className="cards">
              {board.discarded.map((option) => (
                <OptionCard key={option.id} option={option} actions={actions} />
              ))}
            </ul>
          </Fold>
        </div>
      ) : null}
    </>
  )
}

function OptionPrice({ option }: { option: Option }) {
  if (option.total === null) {
    const known = [
      option.flights === null ? null : `Voos ${euro(option.flights)}`,
      option.stay === null ? null : `Estadia ${euro(option.stay)}`,
    ].filter(Boolean)
    return known.length ? <p className="card-price">{known.join(" · ")}</p> : null
  }
  return (
    <p className="card-price">
      <strong>{euro(option.total)}</strong>
      {option.perPersonNight === null ? null : ` · ${euro(option.perPersonNight)} por pessoa e noite`}
    </p>
  )
}

function OptionCard({ option, actions }: { option: Option; actions: Actions }) {
  const [choosing, setChoosing] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const { wishId } = option
  const discarded = option.status === "Descartado"
  const when = [
    rangeYear(option.start, option.end),
    option.nights ? plural(option.nights, "noite", "noites") : null,
    option.expired ? "já passou" : null,
  ].filter(Boolean)
  // "Ideia" is what every card is until something else is said.
  const status = option.status === "Ideia" || discarded ? null : option.status
  const details = [
    status,
    option.people ? plural(option.people, "pessoa", "pessoas") : null,
    option.board,
    option.notes,
  ].filter(Boolean)
  return (
    <li className="card">
      <Cover size="card" sources={option.covers} spot={option.spot} />
      <div className="card-text">
        <button
          type="button"
          className="link card-open"
          onClick={() => actions.open(wishId ? "wish" : "trip", option.id)}
        >
          {option.name || "Sem nome"}
        </button>
        <p className="card-line">{when.join(" · ")}</p>
        {details.length ? <p className="card-line">{details.join(" · ")}</p> : null}
        <OptionPrice option={option} />
        <div className="card-actions">
          {discarded ? null : (
            <AddButton text="Marcar viagem" label={`Marcar viagem: ${option.name}`}>
              {(close) => (
                <PlanForm
                  start={{
                    name: option.name,
                    start: ymd(option.start) ?? "",
                    end: ymd(option.end) ?? "",
                    people: option.people ? String(option.people) : "",
                  }}
                  plan={(draft) => actions.plan(draft, { wishId, tripId: option.tripId })}
                  onClose={close}
                />
              )}
            </AddButton>
          )}
          {wishId ? (
            <button
              ref={trigger}
              type="button"
              className="button icon-button"
              title="Mudar o estado"
              aria-label={`${option.status ?? "Sem estado"}: mudar o estado de ${option.name}`}
              aria-expanded={choosing}
              onClick={() => setChoosing(!choosing)}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <circle cx="4" cy="10" r="1.5" />
                <circle cx="10" cy="10" r="1.5" />
                <circle cx="16" cy="10" r="1.5" />
              </svg>
            </button>
          ) : null}
        </div>
        {choosing && wishId ? (
          <div className="targets" role="group" aria-label={`Estado de ${option.name}`}>
            {WISH_STATES.map((state) => (
              <button
                key={state}
                type="button"
                className="button"
                aria-pressed={state === option.status}
                onClick={() => {
                  setChoosing(false)
                  // A discarded option leaves the list, so the focus goes to the title.
                  if (state === "Descartado") document.getElementById("open-title")?.focus()
                  else trigger.current?.focus()
                  if (state !== option.status) actions.setWishStatus(wishId, state)
                }}
              >
                {state}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  )
}
