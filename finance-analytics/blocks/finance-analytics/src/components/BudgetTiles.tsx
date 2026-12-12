import { useMemo, useState } from "react"
import { formatCount, formatEuro } from "../format"
import {
  goalBarWidths,
  ledFor,
  statusLabel,
  statusRank,
  type GoalLed,
} from "../goalBar"
import type { MoneyRow } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { goalForPeriod } from "../useCategoryGoals"
import { meterFromRatio, StageMeter } from "./StageMeter"

type Props = {
  gastos: MoneyRow[]
  goalsByName: Map<string, number | null>
  monthCount: number
}

type Row = {
  name: string
  total: number
  count: number
  goal: number | null
  ratio: number
  led: GoalLed
}

export function BudgetTiles({ gastos, goalsByName, monthCount }: Props) {
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => {
    const buckets = aggregateByLabel(gastos)
    const mapped: Row[] = buckets.map((b) => {
      const monthly = goalsByName.get(b.name.toLocaleLowerCase("pt-PT"))
      const goal = goalForPeriod(monthly ?? null, monthCount)
      const ratio = goal && goal > 0 ? b.total / goal : Number.NaN
      return {
        name: b.name,
        total: b.total,
        count: b.count,
        goal,
        ratio,
        led: ledFor(ratio, goal != null),
      }
    })
    mapped.sort((a, b) => {
      const rank = statusRank(a.led) - statusRank(b.led)
      if (rank !== 0) return rank
      const ar = Number.isFinite(a.ratio) ? a.ratio : -1
      const br = Number.isFinite(b.ratio) ? b.ratio : -1
      return br - ar
    })
    return mapped
  }, [gastos, goalsByName, monthCount])

  const maxRatio = useMemo(
    () =>
      rows.reduce(
        (m, r) => (Number.isFinite(r.ratio) && r.ratio > m ? r.ratio : m),
        1,
      ),
    [rows],
  )

  const detailRows = useMemo(() => {
    if (!open) return []
    return gastos
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : b.valor - a.valor,
      )
  }, [gastos, open])

  if (rows.length === 0) {
    return <p className="empty">Sem categorias neste período.</p>
  }

  return (
    <div className="tile-grid">
      {rows.map((r) => {
        const hasGoal = r.goal != null
        const { fill, excess } =
          hasGoal && Number.isFinite(r.ratio)
            ? goalBarWidths(r.ratio, maxRatio)
            : { fill: 0, excess: 0 }
        const meter = hasGoal && Number.isFinite(r.ratio)
          ? meterFromRatio(r.ratio)
          : null
        const over = r.led === "over"
        const isOpen = open === r.name
        return (
          <article
            key={r.name}
            className={
              over
                ? `ledger-card is-matched${isOpen ? " open" : ""}`
                : `ledger-card${isOpen ? " open" : ""}`
            }
          >
            <button
              type="button"
              className="ledger-hit"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : r.name)}
            >
              <header className="ledger-spec">
                <span className="spec-left mono">
                  <i className={`wp-dot led-${r.led}`} aria-hidden />
                  {statusLabel(r.led)}
                </span>
                {meter ? (
                  <span className="spec-right mono">
                    <StageMeter filled={meter.filled} tone={meter.tone} />
                  </span>
                ) : null}
              </header>

              <div className="ledger-body">
                <h3 className="ledger-title">{r.name}</h3>
                {hasGoal ? (
                  <>
                    <p className="ledger-amounts mono">
                      <span>{formatEuro(r.total)}</span>
                      <span className="muted"> / {formatEuro(r.goal!)}</span>
                      {over ? (
                        <span className="signal-text">
                          {" "}
                          +{formatEuro(r.total - r.goal!)}
                        </span>
                      ) : null}
                    </p>
                    <div className="goal-track" aria-hidden>
                      <div className="goal-fill" style={{ width: `${fill}%` }} />
                      {excess > 0 ? (
                        <div
                          className="goal-excess"
                          style={{ left: "80%", width: `${excess}%` }}
                        />
                      ) : null}
                      <span className="goal-marker" />
                    </div>
                  </>
                ) : (
                  <p className="ledger-amounts mono">{formatEuro(r.total)}</p>
                )}
              </div>

              <footer className="ledger-foot mono">
                {formatCount(r.count)} mov.
              </footer>
            </button>

            {isOpen ? (
              <ul className="cat-mov-list cat-mov-all">
                {detailRows.map((m) => (
                  <li key={m.id}>
                    <span className="cat-mov-date mono">{m.date}</span>
                    <span className="cat-mov-desc">
                      {m.descricao || m.label}
                    </span>
                    <span className="cat-mov-val mono">
                      {formatEuro(m.valor)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
