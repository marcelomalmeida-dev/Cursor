import { useMemo, useState } from "react"
import { formatCount, formatEuro, formatPercent } from "../format"
import type { MoneyRow } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { goalForPeriod } from "../useCategoryGoals"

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
  led: "off" | "mid" | "over" | "none"
}

function ledFor(ratio: number, hasGoal: boolean): Row["led"] {
  if (!hasGoal) return "none"
  if (ratio > 1) return "over"
  if (ratio >= 0.8) return "mid"
  return "off"
}

/** Track: marker fixed at 80% (= 100% of goal). Neutral fill to marker; excess in signal. */
function barWidths(ratio: number): { fill: number; excess: number } {
  if (!Number.isFinite(ratio) || ratio <= 0) return { fill: 0, excess: 0 }
  const fill = Math.min(ratio, 1) * 80
  const excess = ratio > 1 ? Math.min(ratio - 1, 1) * 20 : 0
  return { fill, excess }
}

export function BudgetRows({ gastos, goalsByName, monthCount }: Props) {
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
      const ar = Number.isFinite(a.ratio) ? a.ratio : -1
      const br = Number.isFinite(b.ratio) ? b.ratio : -1
      return br - ar
    })
    return mapped
  }, [gastos, goalsByName, monthCount])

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
    <div className="budget-list">
      {rows.map((r) => {
        const { fill, excess } = Number.isFinite(r.ratio)
          ? barWidths(r.ratio)
          : { fill: 0, excess: 0 }
        const isOpen = open === r.name
        return (
          <div key={r.name} className={isOpen ? "post-line open" : "post-line"}>
            <button
              type="button"
              className="post-line-btn"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : r.name)}
            >
              <div className="post-line-top">
                <span className="post-name">{r.name}</span>
                <span className="post-meta mono">
                  <i className={`wp-dot led-${r.led}`} aria-hidden />
                  <span className={r.led === "over" ? "signal-text" : undefined}>
                    {formatEuro(r.total)}
                  </span>
                  {r.goal != null && Number.isFinite(r.ratio) ? (
                    <>
                      <span className="sep">·</span>
                      <span className={r.led === "over" ? "signal-text" : undefined}>
                        {formatPercent(r.ratio)} do objetivo
                      </span>
                    </>
                  ) : null}
                  <span className="sep">·</span>
                  <span>{formatCount(r.count)} mov.</span>
                </span>
              </div>
              {r.goal != null ? (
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
              ) : (
                <div className="goal-track bare" aria-hidden>
                  <div
                    className="goal-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        (r.total / Math.max(rows[0]?.total || 1, 1)) * 100,
                      )}%`,
                    }}
                  />
                </div>
              )}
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
          </div>
        )
      })}
    </div>
  )
}
