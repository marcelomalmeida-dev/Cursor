import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { resolveMonthBudget } from "../autoBudget"
import { saldoClass, taxaClass } from "../colors"
import {
  formatEuro,
  formatEuroAbs,
  formatEuroWhole,
  formatPercent,
  sum,
} from "../format"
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
  goal: number | null
  pct: number | null
  over: boolean
}

/** Scroll box with a bottom fade that disappears at the end of the list. */
function ScrollFade({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [atEnd, setAtEnd] = useState(true)
  useEffect(() => {
    const root = box.current
    const target = end.current
    if (!root || !target || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => setAtEnd(entry.isIntersecting),
      { root, threshold: 1 },
    )
    io.observe(target)
    return () => io.disconnect()
  }, [])
  return (
    <div
      className={`flip-scroll${atEnd ? "" : " has-more"}`}
      ref={box}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
      <div ref={end} className="flip-scroll-end" aria-hidden />
    </div>
  )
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
        const withGoal: CatBreak[] = []
        const noGoal: CatBreak[] = []
        let over = 0
        for (const [name, total] of byCat) {
          const monthly = goalsByName.get(name.toLocaleLowerCase("pt-PT"))
          const goal = goalForPeriod(monthly ?? null, 1)
          if (goal != null && goal > 0) {
            const isOver = total > goal
            if (isOver) over += 1
            withGoal.push({
              name,
              spent: total,
              goal,
              pct: total / goal,
              over: isOver,
            })
          } else {
            noGoal.push({
              name,
              spent: total,
              goal: null,
              pct: null,
              over: false,
            })
          }
        }
        withGoal.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
        noGoal.sort((a, b) => b.spent - a.spent)
        const cats = [...withGoal, ...noGoal]
        const firstOverIdx = withGoal.findIndex((c) => !c.over)
        const head = shortMonthAbbr(m.year, m.month)
        const resolved = resolveMonthBudget(
          m.key,
          goalsByName,
          gastosForBudget,
          monthBudgetsByKey.get(m.key),
        )
        const overBudget = m.saidas > resolved.budget && resolved.budget > 0
        const led = overBudget || over > 0 ? "bad" : "off"
        const mov = m.saidaCount + m.entradaCount
        const delta = resolved.budget - m.saidas
        return {
          ...m,
          taxa,
          led,
          over,
          cats,
          head,
          resolved,
          mov,
          overBudget,
          delta,
          firstOverIdx,
        }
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
    <div className="tile-grid cat-grid">
      {tiles.map((m) => {
        const budget = m.resolved.budget
        const track = Math.max(budget, m.saidas, 1)
        const fill = budget > 0 ? (Math.min(m.saidas, budget) / track) * 100 : 0
        const excess =
          budget > 0 ? (Math.max(0, m.saidas - budget) / track) * 100 : 0
        const visible = m.cats
        const showSep =
          m.firstOverIdx > 0 &&
          m.firstOverIdx < visible.length &&
          visible.some((c) => c.over) &&
          visible.some((c) => !c.over && c.goal != null)

        return (
          <FlipTile
            key={m.key}
            className={m.saldo < 0 || m.overBudget ? "is-matched" : ""}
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
                  <div className="tile-slot-progress month-budget-block">
                    <div className="month-budget-row">
                      <span className="muted">
                        orçamento{" "}
                        <span className="mono">{formatEuro(budget)}</span>
                        <span className="month-budget-mode mono muted">
                          {" "}
                          {m.resolved.mode === "manual" ? "manual" : "auto"}
                        </span>
                      </span>
                      <span
                        className={`mono ${m.delta < 0 ? "bad-text" : "good-text"}`}
                      >
                        {m.delta < 0
                          ? `+${formatEuroAbs(m.delta)}`
                          : `−${formatEuroAbs(m.delta)}`}
                      </span>
                    </div>
                    <div className="goal-track bare" aria-hidden>
                      {fill > 0 ? (
                        <div
                          className="goal-fill"
                          style={{ width: `${fill}%` }}
                        />
                      ) : null}
                      {excess > 0 ? (
                        <div
                          className="goal-excess"
                          style={{
                            left: `${fill}%`,
                            width: `${excess}%`,
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="poupar-row">
                      <span className="muted">poupança</span>
                      <span className={`mono ${taxaClass(m.taxa)}`}>
                        {formatPercent(m.taxa)}
                      </span>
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
                  </p>
                </div>
              </>
            }
            back={
              <>
                <header className="ledger-spec tile-slot-head">
                  <span className="spec-left mono">{m.head} · categorias</span>
                  <span className="spec-right mono muted flip-back-hint">
                    ↺ voltar
                  </span>
                </header>
                <div className="ledger-body flip-back-body">
                  {m.cats.length === 0 ? (
                    <p className="empty">Sem categorias.</p>
                  ) : (
                    <>
                      <ScrollFade>
                      <div className="flip-cat-table" role="table">
                        <div className="flip-cat-head" role="row">
                          <span>Categoria</span>
                          <span>Gasto</span>
                          <span>%</span>
                        </div>
                        {visible.map((c, i) => {
                          const pct =
                            c.pct != null ? Math.round(c.pct * 100) : null
                          const barW =
                            c.pct != null
                              ? Math.min(100, Math.max(0, c.pct * 100))
                              : 0
                          const sep =
                            showSep &&
                            i === m.firstOverIdx &&
                            m.firstOverIdx > 0
                          return (
                            <div key={c.name}>
                              {sep ? <div className="flip-cat-sep" /> : null}
                              <div className="flip-cat-row" role="row">
                                <span className="flip-cat-name">
                                  <span className="flip-cat-label">{c.name}</span>
                                  <span className="flip-cat-goal mono muted">
                                    {c.goal != null
                                      ? `objetivo ${formatEuroWhole(c.goal)}`
                                      : "sem objetivo"}
                                  </span>
                                </span>
                                <span className="flip-cat-spent mono">
                                  {formatEuroWhole(c.spent)}
                                </span>
                                <span className="flip-cat-pct">
                                  {pct != null ? (
                                    <>
                                      <span
                                        className={`mono ${c.over ? "bad-text" : ""}`}
                                      >
                                        {pct}%
                                      </span>
                                      <span
                                        className="flip-micro-bar"
                                        aria-hidden
                                      >
                                        <span
                                          className={
                                            c.over
                                              ? "flip-micro-fill over"
                                              : "flip-micro-fill"
                                          }
                                          style={{
                                            width: `${c.over ? 100 : barW}%`,
                                          }}
                                        />
                                      </span>
                                    </>
                                  ) : (
                                    <span className="mono muted">—</span>
                                  )}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      </ScrollFade>
                      <p className="flip-foot mono">
                        {formatEuro(m.saidas)} / {formatEuro(budget)}
                      </p>
                    </>
                  )}
                </div>
              </>
            }
          />
        )
      })}
    </div>
  )
}

export function visibleMonthCount(period: PeriodState): number {
  return Math.max(1, monthChunks(resolveRange(period)).length)
}

export function periodEntradasTotal(entradas: MoneyRow[]): number {
  return sum(entradas.map((r) => r.valor))
}
