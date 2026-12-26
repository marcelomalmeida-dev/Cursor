import { useEffect } from "react"
import type { CostGroup, CostSummary, Trip } from "../../../shared/nextTrip.ts"
import type { SourceStatus } from "../../../shared/signal.ts"
import { PeoplePicker } from "./forms.tsx"
import { Icon, type IconName } from "./Icon.tsx"
import type { Actions } from "./model.ts"
import { euro } from "./text.ts"

const GROUPS: Record<CostGroup["id"], { label: string; icon: IconName }> = {
  transport: { label: "Transportes", icon: "plane" },
  stay: { label: "Estadia", icon: "bed" },
  food: { label: "Restauração", icon: "food" },
  other: { label: "Atividades e outros", icon: "star" },
}

/** What the trip costs, by type. `costs` is null when a source did not arrive: a partial sum would read as the real one. */
export function Costs({
  trip,
  costs,
  expenses,
  actions,
}: {
  trip: Trip
  costs: CostSummary | null
  expenses: SourceStatus
  actions: Actions
}) {
  const { readExpenses } = actions
  useEffect(() => readExpenses(), [readExpenses])
  // No sum shows until everything in it is known, so it does not change under the reader.
  const loading = expenses === "loading"
  return (
    <section className="trip-costs" aria-busy={loading} aria-labelledby="costs-title">
      <h2 id="costs-title" className="sr-only">
        Gastos
      </h2>
      <div className="costs-top">
        {costs ? (
          <p className="money-total">
            {loading ? "…" : euro(costs.total)}
            {!loading && costs.total > 0 && costs.perPerson !== null && trip.people !== 1 ? (
              <span>{euro(costs.perPerson)} por pessoa</span>
            ) : null}
          </p>
        ) : null}
        <div className="costs-people">
          <Icon name="people" />
          <PeoplePicker value={trip.people} setPeople={actions.setPeople} />
        </div>
      </div>
      {expenses === "no-signal" ? <p className="banner">Os gastos ligados à viagem não chegaram.</p> : null}
      {costs ? (
        <ul className="cost-groups">
          {costs.groups.map((group) => (
            <li key={group.id}>
              <Icon name={GROUPS[group.id].icon} />
              <h3>{GROUPS[group.id].label}</h3>
              <p className={`cost-sum${group.total > 0 ? "" : " none"}`}>{loading ? "…" : euro(group.total)}</p>
              {group.left > 0 ? <p className="owed">{euro(group.left)} por pagar</p> : null}
              {group.missing.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="no-price"
                  onClick={() => actions.open(row.kind, row.id)}
                >
                  {row.name || GROUPS[group.id].label} <span className="owed">sem preço</span>
                </button>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
      {costs && !loading && costs.untyped > 0 ? (
        <p className="untyped">
          <span className="owed">{euro(costs.untyped)} fora da soma</span>, em gastos sem Tipo de viagem.
        </p>
      ) : null}
    </section>
  )
}
