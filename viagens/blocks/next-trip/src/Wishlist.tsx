import { useRef, useState } from "react"
import { ymd } from "../../../shared/dates.ts"
import { WISH_STATES, type Option, type WishBoard } from "../../../shared/wishlist.ts"
import { Cover } from "./Cover.tsx"
import { AddButton, PlanForm, WishForm } from "./forms.tsx"
import { Icon } from "./Icon.tsx"
import type { Actions } from "./model.ts"
import { Skeleton } from "./Skeleton.tsx"
import { euro, plural, rangeYear } from "./text.ts"

export function Wishlist({
  board,
  loading,
  noSignal,
  actions,
}: {
  board: WishBoard
  loading: boolean
  noSignal: boolean
  actions: Actions
}) {
  return (
    <>
      <div className="head title-row">
        <h1 id="open-title" className="sr-only" tabIndex={-1}>
          Wishlist
        </h1>
        <AddButton text="Adicionar ideia">
          {(close) => <WishForm addWish={actions.addWish} onClose={close} />}
        </AddButton>
      </div>
      {noSignal ? <p className="banner">A Wishlist não respondeu. Só aparecem os destinos sem datas.</p> : null}
      {loading ? (
        <Skeleton shape="cards" label="A carregar a Wishlist…" />
      ) : (
        <ul className="cards">
          {board.open.map((option) => (
            <OptionCard key={option.id} option={option} actions={actions} />
          ))}
        </ul>
      )}
      {!loading && !noSignal && board.open.length === 0 ? <p className="quiet">Nada por decidir.</p> : null}
      {board.discarded.length ? (
        <details className="fold after-section">
          <summary>{plural(board.discarded.length, "descartada", "descartadas")}</summary>
            <ul className="cards">
              {board.discarded.map((option) => (
                <OptionCard key={option.id} option={option} actions={actions} />
              ))}
            </ul>
        </details>
      ) : null}
    </>
  )
}

function OptionCard({ option, actions }: { option: Option; actions: Actions }) {
  const [choosing, setChoosing] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const { wishId } = option
  const discarded = option.status === "Descartado"
  const price =
    option.total !== null
      ? euro(option.total)
      : option.flights !== null
        ? `Voos ${euro(option.flights)}`
        : option.stay !== null
          ? `Estadia ${euro(option.stay)}`
          : null
  return (
    <li className="card">
      <Cover size="card" sources={option.covers} spot={option.spot} />
      <div className="card-text">
        <div className="card-title">
          <button
            type="button"
            className="link card-open"
            onClick={() => actions.open(wishId ? "wish" : "trip", option.id)}
          >
            {option.name || "Sem nome"}
          </button>
          {price === null ? null : <span className="figure">{price}</span>}
        </div>
        <p className="card-line">
          {rangeYear(option.start, option.end)}
          {option.expired ? <span className="owed">Já passou</span> : null}
        </p>
        <div className="card-actions">
          {discarded ? null : (
            <AddButton text="Marcar viagem" className="button plain" label={`Marcar viagem: ${option.name}`}>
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
              <Icon name="more" />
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
