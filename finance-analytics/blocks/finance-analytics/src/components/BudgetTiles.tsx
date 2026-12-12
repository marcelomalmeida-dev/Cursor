import { useMemo, useState } from "react"
import { crisp, roundedTopBar } from "../chartScale"
import { formatCount, formatEuro } from "../format"
import {
  goalBarWidths,
  ledFor,
  statusLabel,
  statusRank,
  type GoalLed,
} from "../goalBar"
import { MONTHS_PT, monthChunks, monthLabel, resolveRange } from "../period"
import type { MoneyRow, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { goalForPeriod } from "../useCategoryGoals"
import { useChartSize } from "../useChartSize"
import { meterFromRatio, StageMeter } from "./StageMeter"

type Props = {
  gastos: MoneyRow[]
  goalsByName: Map<string, number | null>
  monthCount: number
  period: PeriodState
  multiMonth?: boolean
}

type Row = {
  name: string
  total: number
  count: number
  goal: number | null
  ratio: number
  led: GoalLed
  monthly: number | null
  byMonth: { key: string; total: number; over: boolean }[]
  monthsOver: number
}

function MiniCols({
  byMonth,
  monthlyGoal,
}: {
  byMonth: { key: string; total: number; over: boolean }[]
  monthlyGoal: number | null
}) {
  const { ref, width } = useChartSize<HTMLDivElement>()
  const H = 52
  const LABEL_H = 14
  const RIGHT = monthlyGoal != null && monthlyGoal > 0 ? 44 : 0
  const plotH = H - LABEL_H - 4
  const max = Math.max(monthlyGoal ?? 0, ...byMonth.map((m) => m.total), 1)
  const innerW = Math.max(0, width - RIGHT)
  const band = byMonth.length ? innerW / byMonth.length : 0
  const barW = Math.max(3, Math.min(8, band * 0.5))
  const yAt = (v: number) => 2 + plotH - (v / max) * plotH
  const baseY = crisp(yAt(0))
  const goalY = monthlyGoal != null && monthlyGoal > 0 ? crisp(yAt(monthlyGoal)) : null

  return (
    <div className="chart mini-cols" ref={ref} style={{ height: H }} aria-hidden>
      {width > 0 ? (
        <svg width={width} height={H}>
          <line
            className="mini-base"
            x1={0}
            x2={innerW}
            y1={baseY}
            y2={baseY}
            shapeRendering="crispEdges"
          />
          {byMonth.map((m, i) => {
            const h = Math.max(0, baseY - 0.5 - yAt(m.total))
            const x = band * (i + 0.5) - barW / 2
            const [y, mm] = m.key.split("-").map(Number)
            return (
              <g key={m.key}>
                {h >= 0.5 ? (
                  <path
                    className={m.over ? "mini-bar over" : "mini-bar"}
                    d={roundedTopBar(x, baseY - 0.5 - h, barW, h, 1.5)}
                  >
                    <title>{`${monthLabel(y, mm)} · ${formatEuro(m.total)}`}</title>
                  </path>
                ) : null}
                <text x={band * (i + 0.5)} y={H - 2} textAnchor="middle">
                  {MONTHS_PT[mm - 1].charAt(0)}
                </text>
              </g>
            )
          })}
          {goalY != null ? (
            <>
              <line
                className="mini-goal"
                x1={0}
                x2={innerW}
                y1={goalY}
                y2={goalY}
                shapeRendering="crispEdges"
              />
              <text x={innerW + 6} y={goalY} dominantBaseline="middle">
                {`${Math.round(monthlyGoal!)} €`}
              </text>
            </>
          ) : null}
        </svg>
      ) : null}
    </div>
  )
}

export function BudgetTiles({
  gastos,
  goalsByName,
  monthCount,
  period,
  multiMonth = false,
}: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const chunks = useMemo(
    () => monthChunks(resolveRange(period)),
    [period],
  )

  const rows = useMemo(() => {
    const buckets = aggregateByLabel(gastos)
    const mapped: Row[] = buckets.map((b) => {
      const monthly = goalsByName.get(b.name.toLocaleLowerCase("pt-PT")) ?? null
      const goal = goalForPeriod(monthly, monthCount)
      const ratio = goal && goal > 0 ? b.total / goal : Number.NaN
      const byMonth = chunks.map((c) => {
        const key = c.start.slice(0, 7)
        const total = gastos
          .filter((r) => r.label === b.name && r.date.startsWith(key))
          .reduce((s, r) => s + r.valor, 0)
        const over = monthly != null && monthly > 0 && total > monthly
        return { key, total, over }
      })
      const monthsOver = byMonth.filter((m) => m.over).length
      return {
        name: b.name,
        total: b.total,
        count: b.count,
        goal,
        ratio,
        led: ledFor(ratio, goal != null),
        monthly,
        byMonth,
        monthsOver,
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
  }, [gastos, goalsByName, monthCount, chunks])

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
          hasGoal && Number.isFinite(r.ratio) && !multiMonth
            ? goalBarWidths(r.ratio, maxRatio)
            : { fill: 0, excess: 0 }
        const meter =
          hasGoal && Number.isFinite(r.ratio)
            ? meterFromRatio(r.ratio)
            : null
        const over = r.led === "over"
        const isOpen = open === r.name
        const head = multiMonth && r.monthsOver > 0
          ? statusLabel("over", `${r.monthsOver}/${chunks.length}`)
          : statusLabel(r.led)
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
                  {head}
                </span>
                {meter && !multiMonth ? (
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
                        <span className="bad-text">
                          {" "}
                          +{formatEuro(r.total - r.goal!)}
                        </span>
                      ) : null}
                    </p>
                    {multiMonth ? (
                      <MiniCols
                        byMonth={r.byMonth}
                        monthlyGoal={r.monthly}
                      />
                    ) : (
                      <div className="goal-track" aria-hidden>
                        <div
                          className="goal-fill"
                          style={{ width: `${fill}%` }}
                        />
                        {excess > 0 ? (
                          <div
                            className="goal-excess"
                            style={{ left: "80%", width: `${excess}%` }}
                          />
                        ) : null}
                        <span className="goal-marker" />
                      </div>
                    )}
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
