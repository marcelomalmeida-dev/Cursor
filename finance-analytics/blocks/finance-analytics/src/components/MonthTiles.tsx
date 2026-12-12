import { useMemo } from "react"
import { resolveMonthBudget } from "../autoBudget"
import { saldoClass, taxaClass } from "../colors"
import { formatEuro, formatPercent, sum } from "../format"
import { monthChunks, resolveRange, todayParts } from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { goalForPeriod } from "../useCategoryGoals"
import { FlipTile } from "./FlipTile"
import { shortMonthAbbr } from "./MonthSpotCard"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  goalsByName: Map<string, number | null>
  monthBudgetsByKey: Map<string, number | null>
  gastosForBudget: MoneyRow[]
}

type CatBreak = {
  name: string
  spent: number
  goal: number
  pct: number
  over: boolean
}

export function MonthTiles({
  period,
  gastos,
  entradas,
  goalsByName,
  monthBudgetsByKey,
  gastosForBudget,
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
        const monthGastos = gastos.filter((r) => r.date.startsWith(m.key))
        const byCat = new Map<string, number>()
        for (const r of monthGastos) {
          byCat.set(r.label, (byCat.get(r.label) ?? 0) + r.valor)
        }
        const cats: CatBreak[] = []
        let over = 0
        for (const [name, total] of byCat) {
          const monthly = goalsByName.get(name.toLocaleLowerCase("pt-PT"))
          const goal = goalForPeriod(monthly ?? null, 1)
          if (goal != null && goal > 0) {
            const isOver = total > goal
            if (isOver) over += 1
            cats.push({
              name,
              spent: total,
              goal,
              pct: total / goal,
              over: isOver,
            })
          }
        }
        cats.sort((a, b) => b.pct - a.pct)
        const head = shortMonthAbbr(m.year, m.month)
        const led = m.saldo < 0 || over > 0 ? "bad" : "off"
        const resolved = resolveMonthBudget(
          m.key,
          goalsByName,
          gastosForBudget,
          monthBudgetsByKey.get(m.key),
        )
        const mov = m.saidaCount + m.entradaCount
        return { ...m, taxa, led, over, cats, head, resolved, mov }
      })
  }, [
    months,
    gastos,
    gastosForBudget,
    goalsByName,
    monthBudgetsByKey,
    today.year,
    today.month,
  ])

  if (tiles.length === 0) {
    return <p className="empty">Sem meses neste período.</p>
  }

  return (
    <div className="tile-grid">
      {tiles.map((m) => (
        <FlipTile
          key={m.key}
          className={m.saldo < 0 ? "is-matched" : ""}
          label={`${m.head}: ver detalhe por categoria`}
          front={
            <>
              <header className="ledger-spec tile-slot-head">
                <span className="spec-left mono">{m.head}</span>
                <span className="spec-right mono">
                  <span className="muted">{m.mov} mov.</span>
                  <i className={`wp-dot led-${m.led}`} aria-hidden />
                </span>
              </header>
              <div className="ledger-body">
                <p className={`ledger-saldo ${saldoClass(m.saldo)}`}>
                  {formatEuro(m.saldo)}
                </p>
                <div className="month-flow">
                  <div className="month-flow-row">
                    <span className="muted">entradas</span>
                    <span className="mono good-text">
                      {formatEuro(m.entradas)}
                    </span>
                  </div>
                  <div className="month-flow-row">
                    <span className="muted">saídas</span>
                    <span className="mono">{formatEuro(m.saidas)}</span>
                  </div>
                </div>
                <div className="tile-slot-progress">
                  <div className="poupar-row">
                    <span className="muted">poupança</span>
                    <span className={`mono ${taxaClass(m.taxa)}`}>
                      {formatPercent(m.taxa)}
                    </span>
                  </div>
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
                          Math.max(
                            0,
                            (Number.isFinite(m.taxa) ? m.taxa : 0) * 100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <p className="tile-secondary">
                  {m.over > 0 ? (
                    <>
                      <span className="bad-text mono">{m.over}</span>
                      {" categorias acima do objetivo"}
                    </>
                  ) : (
                    <span className="muted">tudo dentro do objetivo</span>
                  )}
                  <span className="mono muted">
                    {" · "}
                    {formatEuro(m.resolved.budget)}{" "}
                    {m.resolved.mode === "manual" ? "manual" : "auto"}
                  </span>
                </p>
              </div>
            </>
          }
          back={
            <>
              <header className="ledger-spec tile-slot-head">
                <span className="spec-left mono">{m.head} · categorias</span>
              </header>
              <div className="ledger-body flip-back-body">
                {m.cats.length === 0 ? (
                  <p className="empty">Sem categorias com objetivo.</p>
                ) : (
                  <ul className="flip-cat-list">
                    {m.cats.map((c) => (
                      <li
                        key={c.name}
                        className={c.over ? "bad-text" : undefined}
                      >
                        <span className="flip-cat-name">{c.name}</span>
                        <span className="flip-cat-vals mono">
                          {formatEuro(c.spent)} / {formatEuro(c.goal)} ·{" "}
                          {Math.round(c.pct * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          }
        />
      ))}
    </div>
  )
}

export function visibleMonthCount(period: PeriodState): number {
  return Math.max(1, monthChunks(resolveRange(period)).length)
}

export function periodEntradasTotal(entradas: MoneyRow[]): number {
  return sum(entradas.map((r) => r.valor))
}
