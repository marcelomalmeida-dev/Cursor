import { useRef, useState } from "react"
import { ymd } from "../../../shared/dates.ts"
import { formatEuro } from "../../../shared/money.ts"
import { WISH_STATES, type Option, type WishBoard } from "../../../shared/wishlist.ts"
import { Fold } from "./Days.tsx"
import { AddButton, PlanForm, WishForm } from "./forms.tsx"
import type { Actions } from "./model.ts"
import { plural, rangeShort } from "./text.ts"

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
      <div className="head">
        <h1>Wishlist</h1>
        <p className="when">Hipóteses para comparar. Marca uma e ela passa a viagem.</p>
      </div>
      {noSignal ? <p className="banner">A Wishlist não respondeu. Só aparecem os destinos sem datas.</p> : null}
      {loading ? <p className="empty">A carregar a Wishlist…</p> : null}
      <section className="section" aria-labelledby="open-title">
        <h2 id="open-title" tabIndex={-1}>
          Por decidir
        </h2>
        {!loading && !noSignal && board.open.length === 0 ? <p className="quiet">Nada por decidir.</p> : null}
        <ul className="rows">
          {board.open.map((option) => (
            <OptionRow key={option.id} option={option} actions={actions} />
          ))}
        </ul>
        <div className="after-rows">
          <AddButton text="Adicionar ideia">
            {(close) => <WishForm addWish={actions.addWish} onClose={close} />}
          </AddButton>
        </div>
      </section>
      <div className="folds">
        {board.planned.length ? (
          <Fold label={plural(board.planned.length, "já é viagem", "já são viagens")}>
            <ul className="rows">
              {board.planned.map(({ option, trip }) => (
                <li key={option.id} className="row">
                  <OptionText option={option} actions={actions} />
                  <button
                    type="button"
                    className="button"
                    aria-label={`Ver viagem: ${trip.title}`}
                    onClick={() => onChoose(trip.id)}
                  >
                    Ver viagem
                  </button>
                </li>
              ))}
            </ul>
          </Fold>
        ) : null}
        {board.discarded.length ? (
          <Fold label={plural(board.discarded.length, "descartada", "descartadas")}>
            <ul className="rows">
              {board.discarded.map((option) => (
                <OptionRow key={option.id} option={option} actions={actions} />
              ))}
            </ul>
          </Fold>
        ) : null}
      </div>
    </>
  )
}

function OptionText({ option, actions }: { option: Option; actions: Actions }) {
  const from = ymd(option.start)
  const when = from
    ? [
        `${rangeShort(from, ymd(option.end) ?? from)} ${from.slice(0, 4)}`,
        option.nights ? plural(option.nights, "noite", "noites") : null,
        option.expired ? "já passou" : null,
      ]
    : ["Sem datas"]
  const details = [
    option.people ? plural(option.people, "pessoa", "pessoas") : null,
    option.board,
    option.notes,
  ].filter(Boolean)
  return (
    <div className="row-text">
      <button
        type="button"
        className="link"
        onClick={() => actions.open(option.wishId ? "wish" : "trip", option.id)}
      >
        {option.name || "Sem nome"}
      </button>
      <p className="row-meta">{when.filter(Boolean).join(" · ")}</p>
      {details.length ? <p className="row-meta">{details.join(" · ")}</p> : null}
    </div>
  )
}

function OptionPrice({ option }: { option: Option }) {
  if (option.flights === null && option.stay === null) return null
  const parts = [
    option.flights === null ? "sem estimativa de voos" : `voos ${formatEuro(option.flights)}`,
    option.stay === null ? "sem estimativa de estadia" : `estadia ${formatEuro(option.stay)}`,
  ]
  return (
    <div className="price">
      {option.total !== null ? <p className="figure-big">{formatEuro(option.total)}</p> : null}
      <p className="row-meta">{parts.join(" · ")}</p>
      {option.perPersonNight !== null ? (
        <p className="row-meta">{formatEuro(option.perPersonNight)} por pessoa e noite</p>
      ) : null}
    </div>
  )
}

function OptionRow({ option, actions }: { option: Option; actions: Actions }) {
  const [choosing, setChoosing] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const { wishId } = option
  const discarded = option.status === "Descartado"
  return (
    <li className="row option">
      <OptionText option={option} actions={actions} />
      <OptionPrice option={option} />
      <div className="option-actions">
        {wishId ? (
          <button
            ref={trigger}
            type="button"
            className="button quiet-button state"
            aria-label={`${option.status ?? "Sem estado"}: mudar o estado de ${option.name}`}
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            {option.status ?? "Sem estado"}
          </button>
        ) : null}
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
                // A discarded option leaves the list, so the focus goes to its heading.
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
    </li>
  )
}
