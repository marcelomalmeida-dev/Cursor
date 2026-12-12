import { useMemo } from "react"
import { formatCount, formatEuro, formatPercent, sum } from "../format"
import type { MoneyRow, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { shortMonthLabel } from "./MonthSpotCard"

type Props = {
  entradas: MoneyRow[]
  period: PeriodState
}

export function EntradasTiles({ entradas, period }: Props) {
  const rows = useMemo(() => {
    const buckets = aggregateByLabel(entradas)
    const total = sum(buckets.map((b) => b.total))
    return buckets
      .map((b) => ({
        name: b.name,
        total: b.total,
        count: b.count,
        share: total > 0 ? b.total / total : 0,
      }))
      .sort((a, b) => b.total - a.total)
  }, [entradas])

  if (rows.length === 0) {
    return (
      <div className="tile-grid single">
        <article className="ledger-card muted-card">
          <div className="ledger-body">
            <p className="empty">
              Sem entradas registadas em {shortMonthLabel(period)}.
            </p>
          </div>
        </article>
      </div>
    )
  }

  return (
    <div className="tile-grid compact">
      {rows.map((r) => (
        <article key={r.name} className="ledger-card">
          <header className="ledger-spec">
            <span className="spec-left mono">
              <i className="wp-dot led-teal" aria-hidden />
              Entrada
            </span>
            <span className="spec-right mono">
              {formatPercent(r.share)} do total
            </span>
          </header>
          <div className="ledger-body">
            <h3 className="ledger-title">{r.name}</h3>
            <p className="ledger-amounts mono teal">{formatEuro(r.total)}</p>
            <div className="goal-track bare" aria-hidden>
              <div
                className="goal-fill teal"
                style={{
                  width: `${Math.max(2, r.share * 100)}%`,
                }}
              />
            </div>
          </div>
          <footer className="ledger-foot mono">
            {formatCount(r.count)} mov.
          </footer>
        </article>
      ))}
    </div>
  )
}
