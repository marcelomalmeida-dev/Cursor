import { useMemo } from "react"
import { formatCount, formatEuro, formatPercent, sum } from "../format"
import type { MoneyRow, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { FlipTile } from "./FlipTile"
import { shortMonthLabel } from "./MonthSpotCard"

type Props = {
  entradas: MoneyRow[]
  period: PeriodState
}

type SourceRow = {
  name: string
  total: number
  count: number
  share: number
}

const SMALL_SHARE = 0.05

export function EntradasTiles({ entradas, period }: Props) {
  const { main, other, otherSources } = useMemo(() => {
    const buckets = aggregateByLabel(entradas)
    const total = sum(buckets.map((b) => b.total))
    const all: SourceRow[] = buckets
      .map((b) => ({
        name: b.name,
        total: b.total,
        count: b.count,
        share: total > 0 ? b.total / total : 0,
      }))
      .sort((a, b) => b.total - a.total)

    const small = all.filter((r) => r.share < SMALL_SHARE)
    // Only group when 2+ small sources
    if (small.length >= 2) {
      const main = all.filter((r) => r.share >= SMALL_SHARE)
      const otherTotal = sum(small.map((r) => r.total))
      const otherCount = sum(small.map((r) => r.count))
      const other: SourceRow = {
        name: "Outras fontes",
        total: otherTotal,
        count: otherCount,
        share: total > 0 ? otherTotal / total : 0,
      }
      return { main, other, otherSources: small }
    }
    return { main: all, other: null, otherSources: [] as SourceRow[] }
  }, [entradas])

  if (main.length === 0 && !other) {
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
    <div className="tile-grid">
      {main.map((r) => (
        <article key={r.name} className="ledger-card tile-slots">
          <header className="ledger-spec tile-slot-head">
            <span className="spec-left mono">
              <i className="wp-dot led-good" aria-hidden />
              Entrada
            </span>
            <span className="spec-right mono">
              {formatPercent(r.share)} do total
            </span>
          </header>
          <div className="ledger-body">
            <h3 className="ledger-title">{r.name}</h3>
            <p className="ledger-value-row mono">
              <span className="ledger-amounts good-text">
                {formatEuro(r.total)}
              </span>
              <span className="ledger-mov muted">
                {formatCount(r.count)} mov.
              </span>
            </p>
            <div className="tile-slot-progress">
              <div className="goal-track bare" aria-hidden>
                <div
                  className="goal-fill good"
                  style={{ width: `${Math.max(2, r.share * 100)}%` }}
                />
              </div>
            </div>
            <div className="tile-slot-foot" />
          </div>
        </article>
      ))}

      {other ? (
        <FlipTile
          label="Outras fontes: ver detalhe"
          front={
            <>
              <header className="ledger-spec tile-slot-head">
                <span className="spec-left mono">
                  <i className="wp-dot led-off" aria-hidden />
                  Entrada
                </span>
                <span className="spec-right mono">
                  {formatPercent(other.share)} do total
                </span>
              </header>
              <div className="ledger-body">
                <h3 className="ledger-title">{other.name}</h3>
                <p className="ledger-value-row mono">
                  <span className="ledger-amounts good-text">
                    {formatEuro(other.total)}
                  </span>
                  <span className="ledger-mov muted">
                    {formatCount(other.count)} mov.
                  </span>
                </p>
                <div className="tile-slot-progress">
                  <div className="goal-track bare" aria-hidden>
                    <div
                      className="goal-fill good"
                      style={{
                        width: `${Math.max(2, other.share * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <p className="tile-secondary mono muted">
                  {otherSources.length} fontes · clica para ver
                </p>
              </div>
            </>
          }
          back={
            <>
              <header className="ledger-spec tile-slot-head">
                <span className="spec-left mono">Outras fontes</span>
              </header>
              <div className="ledger-body flip-back-body">
                <ul className="flip-cat-list">
                  {otherSources.map((s) => (
                    <li key={s.name}>
                      <span className="flip-cat-name">{s.name}</span>
                      <span className="flip-cat-vals mono">
                        {formatEuro(s.total)} · {formatPercent(s.share)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          }
        />
      ) : null}
    </div>
  )
}
