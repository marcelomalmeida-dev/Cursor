import { useMemo } from "react"
import { saldoClass, taxaClass, taxaLed } from "../colors"
import { formatEuro, formatPercent, sum } from "../format"
import { monthChunks, resolveRange, todayParts } from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { goalForPeriod } from "../useCategoryGoals"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  goalsByName: Map<string, number | null>
}

export function MonthTiles({
  period,
  gastos,
  entradas,
  goalsByName,
}: Props) {
  const today = todayParts()
  const { months } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )

  const tiles = useMemo(() => {
    return months
      .filter((m) => {
        if (m.year > today.year) return false
        if (m.year === today.year && m.month > today.month) return false
        return true
      })
      .map((m) => {
        const taxa = m.entradas > 0 ? m.saldo / m.entradas : Number.NaN
        const led = taxaLed(taxa, m.saldo)
        const monthGastos = gastos.filter((r) => r.date.startsWith(m.key))
        const byCat = new Map<string, number>()
        for (const r of monthGastos) {
          byCat.set(r.label, (byCat.get(r.label) ?? 0) + r.valor)
        }
        let over = 0
        for (const [name, total] of byCat) {
          const monthly = goalsByName.get(name.toLocaleLowerCase("pt-PT"))
          const goal = goalForPeriod(monthly ?? null, 1)
          if (goal != null && total > goal) over += 1
        }
        return { ...m, taxa, led, over }
      })
  }, [months, gastos, goalsByName, today.year, today.month])

  if (tiles.length === 0) {
    return <p className="empty">Sem meses neste período.</p>
  }

  return (
    <div className="tile-grid">
      {tiles.map((m) => (
        <article key={m.key} className="ledger-card">
          <header className="ledger-spec">
            <span className="spec-left mono">{m.label.toUpperCase()}</span>
            <span className="spec-right">
              <i className={`wp-dot led-${m.led}`} aria-hidden />
            </span>
          </header>
          <div className="ledger-body">
            <p className={`ledger-saldo mono ${saldoClass(m.saldo)}`}>
              {formatEuro(m.saldo)}
            </p>
            <p className="ledger-amounts mono">
              <span className="good-text">
                entradas {formatEuro(m.entradas)}
              </span>
              <span className="sep"> · </span>
              <span className="data-text">
                saídas {formatEuro(m.saidas)}
              </span>
            </p>
            <div className="goal-track bare" aria-hidden>
              <div
                className={
                  Number.isFinite(m.taxa) && m.taxa >= 0.2
                    ? "goal-fill good"
                    : "goal-fill"
                }
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, (Number.isFinite(m.taxa) ? m.taxa : 0) * 100),
                  )}%`,
                }}
              />
            </div>
            <p className={`mono ${taxaClass(m.taxa)}`} style={{ fontSize: 12 }}>
              poupança {formatPercent(m.taxa)}
            </p>
          </div>
          <footer
            className={`ledger-foot mono ${m.over > 0 ? "bad-text" : ""}`}
          >
            {m.over > 0
              ? `${m.over} categorias acima do objetivo`
              : "tudo dentro do objetivo"}
          </footer>
        </article>
      ))}
    </div>
  )
}

/** Count months in the resolved (and clipped) period. */
export function visibleMonthCount(period: PeriodState): number {
  return Math.max(1, monthChunks(resolveRange(period)).length)
}

export function periodEntradasTotal(entradas: MoneyRow[]): number {
  return sum(entradas.map((r) => r.valor))
}
