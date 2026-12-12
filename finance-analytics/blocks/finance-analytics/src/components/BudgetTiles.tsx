import { useId, useMemo, useState } from "react"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import { crisp, roundedTopBar } from "../chartScale"
import { formatCount, formatEuro } from "../format"
import {
  goalBarWidths,
  statusDotClass,
  statusLabel,
  statusRank,
  type GoalLed,
  type StatusInfo,
} from "../goalBar"
import {
  MONTHS_PT_SHORT,
  monthChunks,
  monthLabel,
  resolveRange,
  todayParts,
} from "../period"
import type { MoneyRow, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import {
  goalForPeriod,
  type CategoryGoalRow,
} from "../useCategoryGoals"
import { useChartSize } from "../useChartSize"
import { GoalField } from "./GoalField"
import { NewExpenseForm } from "./NewExpenseForm"
import { meterFromRatio, StageMeter } from "./StageMeter"

type Props = {
  gastos: MoneyRow[]
  goalsByName: Map<string, number | null>
  goalRows: CategoryGoalRow[]
  canEditGoals: boolean
  onGoalCommit: (
    row: CategoryGoalRow,
    next: number | null,
  ) => Promise<string | null>
  monthCount: number
  period: PeriodState
  multiMonth?: boolean
  /** 12-month averages for categories without a goal. */
  unbudgetedAvgByName?: Map<string, number>
  monthPagesByKey: Map<string, { page: NotionPage }>
}

function shortMovDate(date: string): string {
  const d = Number(date.slice(8, 10))
  const m = Number(date.slice(5, 7))
  if (!d || !m) return date
  return `${d} ${MONTHS_PT_SHORT[m - 1]}`
}

type Row = {
  name: string
  total: number
  count: number
  goal: number | null
  ratio: number
  led: GoalLed
  status: StatusInfo
  monthly: number | null
  byMonth: { key: string; total: number; over: boolean }[]
  monthsOver: number
  secondary: string | null
  unbudgetedAvg: number | null
}

function MiniCols({
  byMonth,
  monthlyGoal,
}: {
  byMonth: { key: string; total: number; over: boolean }[]
  monthlyGoal: number | null
}) {
  const { ref, width } = useChartSize<HTMLDivElement>()
  const today = todayParts()
  const H = 52
  const LABEL_H = 16
  const RIGHT = monthlyGoal != null && monthlyGoal > 0 ? 44 : 0
  const plotH = H - LABEL_H - 4
  const max = Math.max(monthlyGoal ?? 0, ...byMonth.map((m) => m.total), 1)
  const innerW = Math.max(0, width - RIGHT)
  const band = byMonth.length ? innerW / byMonth.length : 0
  const barW = Math.max(3, Math.min(8, band * 0.5))
  const skipLabels = band > 0 && band < 22
  const yAt = (v: number) => 2 + plotH - (v / max) * plotH
  const baseY = crisp(yAt(0))
  const goalY =
    monthlyGoal != null && monthlyGoal > 0 ? crisp(yAt(monthlyGoal)) : null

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
            const isCurrent =
              y === today.year && mm === today.month
            const showLabel = !skipLabels || i % 2 === 0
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
                {showLabel ? (
                  <text
                    className={isCurrent ? "mini-month-now" : "mini-month"}
                    x={band * (i + 0.5)}
                    y={H - 2}
                    textAnchor="middle"
                  >
                    {MONTHS_PT_SHORT[mm - 1]}
                  </text>
                ) : null}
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

function Chevron({ open }: { open: boolean }) {
  return (
    <span className={`tile-chevron${open ? " open" : ""}`} aria-hidden>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.5 4.25 L6 7.75 L9.5 4.25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export function BudgetTiles({
  gastos,
  goalsByName,
  goalRows,
  canEditGoals,
  onGoalCommit,
  monthCount,
  period,
  multiMonth = false,
  unbudgetedAvgByName,
  monthPagesByKey,
}: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const [editingGoal, setEditingGoal] = useState<string | null>(null)
  const [canInsert, setCanInsert] = useState(true)
  const [extra, setExtra] = useState<MoneyRow[]>([])
  const listId = useId()
  const chunks = useMemo(
    () => monthChunks(resolveRange(period)),
    [period],
  )

  const allGastos = useMemo(() => [...gastos, ...extra], [gastos, extra])

  const rows = useMemo(() => {
    const buckets = aggregateByLabel(allGastos)
    const mapped: Row[] = buckets.map((b) => {
      const monthly =
        goalsByName.get(b.name.toLocaleLowerCase("pt-PT")) ?? null
      const goal = goalForPeriod(monthly, monthCount)
      const ratio = goal && goal > 0 ? b.total / goal : Number.NaN
      const byMonth = chunks.map((c) => {
        const key = c.start.slice(0, 7)
        const total = allGastos
          .filter((r) => r.label === b.name && r.date.startsWith(key))
          .reduce((s, r) => s + r.valor, 0)
        const over = monthly != null && monthly > 0 && total > monthly
        return { key, total, over }
      })
      const monthsOver = byMonth.filter((m) => m.over).length
      const status = statusLabel(b.total, goal)
      const led = status.led
      const unbudgetedAvg =
        goal == null || !(goal > 0)
          ? (unbudgetedAvgByName?.get(b.name) ?? null)
          : null
      const secondary =
        multiMonth && monthsOver > 0
          ? `passou em ${monthsOver} de ${chunks.length} meses`
          : null
      return {
        name: b.name,
        total: b.total,
        count: b.count,
        goal,
        ratio,
        led,
        status,
        monthly,
        byMonth,
        monthsOver,
        secondary,
        unbudgetedAvg,
      }
    })
    mapped.sort((a, b) => {
      const aNo = a.goal == null || !(a.goal > 0) ? 1 : 0
      const bNo = b.goal == null || !(b.goal > 0) ? 1 : 0
      if (aNo !== bNo) return aNo - bNo
      const rank = statusRank(a.led) - statusRank(b.led)
      if (rank !== 0) return rank
      const ar = Number.isFinite(a.ratio) ? a.ratio : -1
      const br = Number.isFinite(b.ratio) ? b.ratio : -1
      return br - ar
    })
    return mapped
  }, [
    allGastos,
    goalsByName,
    monthCount,
    chunks,
    multiMonth,
    unbudgetedAvgByName,
  ])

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
    return allGastos
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : b.valor - a.valor,
      )
  }, [allGastos, open])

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
          hasGoal && Number.isFinite(r.ratio) ? meterFromRatio(r.ratio) : null
        const over = r.led === "over"
        const near = r.led === "mid"
        const isOpen = open === r.name
        const panelId = `${listId}-${r.name.replace(/\s+/g, "-")}`
        const borderClass = over
          ? "is-matched"
          : near
            ? "is-near"
            : ""
        return (
          <article
            key={r.name}
            className={`ledger-card tile-slots${borderClass ? ` ${borderClass}` : ""}${isOpen ? " open" : ""}`}
          >
            <button
              type="button"
              className="ledger-hit"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : r.name)}
            >
              <header className="ledger-spec tile-slot-head">
                <span className="spec-left">
                  <h3 className="ledger-title in-spec">{r.name}</h3>
                </span>
                <span className="spec-right mono">
                  {meter && !multiMonth ? (
                    <StageMeter filled={meter.filled} tone={meter.tone} />
                  ) : null}
                  <Chevron open={isOpen} />
                </span>
              </header>

              <div className="ledger-body">
                <p className="ledger-value-row">
                  <span className="ledger-amounts tile-value mono">
                    {hasGoal ? (
                      <>
                        <span className="tile-spent">{formatEuro(r.total)}</span>
                        <span className="muted"> / {formatEuro(r.goal!)}</span>
                        {over ? (
                          <span className="bad-text">
                            {" "}
                            +{formatEuro(r.total - r.goal!)}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="tile-spent">{formatEuro(r.total)}</span>
                    )}
                  </span>
                  <span className="ledger-mov muted mono">
                    {formatCount(r.count)} mov.
                  </span>
                </p>

                <div className="tile-status-bar">
                  {hasGoal ? (
                    <span className={`status-label mono status-${r.status.tone}`}>
                      {r.status.tone !== "muted" ? (
                        <i
                          className={`wp-dot ${statusDotClass(r.status.tone)}`}
                          aria-hidden
                        />
                      ) : null}
                      {r.status.text}
                    </span>
                  ) : (
                    <span className="status-label mono status-muted">
                      sem objetivo
                      {r.unbudgetedAvg != null && r.unbudgetedAvg > 0
                        ? ` · média 12 meses ~${formatEuro(r.unbudgetedAvg)}`
                        : ""}
                    </span>
                  )}
                  <div className="tile-slot-progress">
                    {multiMonth && hasGoal ? (
                      <MiniCols byMonth={r.byMonth} monthlyGoal={r.monthly} />
                    ) : hasGoal ? (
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
                    ) : (
                      <div className="tile-slot-foot" />
                    )}
                  </div>
                </div>

                {r.secondary ? (
                  <p className="tile-secondary mono muted">{r.secondary}</p>
                ) : (
                  <div className="tile-slot-foot" />
                )}
              </div>
            </button>

            {isOpen ? (
              <div className="cat-open-panel" id={panelId}>
                {(() => {
                  const goalRow = goalRows.find(
                    (g) =>
                      g.name.toLocaleLowerCase("pt-PT") ===
                      r.name.toLocaleLowerCase("pt-PT"),
                  )
                  const editing = editingGoal === r.name
                  return (
                    <>
                      <NewExpenseForm
                        categoryName={r.name}
                        categoryPage={goalRow?.page ?? null}
                        period={period}
                        disabled={!canInsert}
                        monthPageForDate={(date) =>
                          monthPagesByKey.get(date.slice(0, 7))?.page ?? null
                        }
                        onPermissionDenied={() => setCanInsert(false)}
                        onCreated={(row) =>
                          setExtra((prev) => [
                            {
                              id: row.id,
                              date: row.date,
                              valor: row.valor,
                              label: row.label,
                              descricao: row.descricao,
                            },
                            ...prev,
                          ])
                        }
                      />
                      <ul className="cat-mov-list cat-mov-all">
                        {detailRows.map((m) => (
                          <li key={m.id}>
                            <span className="cat-mov-date mono">
                              {shortMovDate(m.date)}
                            </span>
                            <span className="cat-mov-desc">
                              {m.descricao || m.label}
                            </span>
                            <span className="cat-mov-val mono">
                              {formatEuro(m.valor)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {goalRow ? (
                        <div
                          className="cat-goal-foot"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {editing ? (
                            <GoalField
                              label={`Objetivo mensal de ${r.name}`}
                              displayLabel="Objetivo mensal"
                              value={goalRow.objectivoMensal}
                              disabled={!canEditGoals}
                              onCommit={async (next) => {
                                const err = await onGoalCommit(goalRow, next)
                                if (!err) setEditingGoal(null)
                                return err
                              }}
                            />
                          ) : (
                            <p className="cat-goal-compact muted">
                              objetivo mensal{" "}
                              {goalRow.objectivoMensal != null
                                ? formatEuro(goalRow.objectivoMensal)
                                : "—"}
                              {canEditGoals ? (
                                <button
                                  type="button"
                                  className="cat-goal-edit-btn"
                                  aria-label={`Editar objetivo mensal de ${r.name}`}
                                  onClick={() => setEditingGoal(r.name)}
                                >
                                  <svg
                                    width="11"
                                    height="11"
                                    viewBox="0 0 12 12"
                                    aria-hidden
                                  >
                                    <path
                                      d="M8.5 1.5l2 2L4 10H2V8L8.5 1.5z"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.2"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </button>
                              ) : null}
                            </p>
                          )}
                        </div>
                      ) : null}
                    </>
                  )
                })()}
              </div>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
