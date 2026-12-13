import { useMemo, useState } from "react"
import {
  paceAtDay,
  paceProfile,
  resolveMonthBudget,
} from "../autoBudget"
import { saldoClass, taxaClass } from "../colors"
import {
  formatEuro,
  formatEuroAbs,
  formatEuroWhole,
  formatPercent,
  sum,
} from "../format"
import {
  daysInMonth,
  MONTHS_PT_LONG,
  MONTHS_PT_SHORT,
  monthChunks,
  monthKey,
  quarterOf,
  rangeLabel,
  resolveRange,
  todayParts,
  ymd,
} from "../period"
import { sumMonthlyGoals } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import type { CategoryGoalRow } from "../useCategoryGoals"
import type { MonthBudgetRow } from "../useMonthBudgets"
import { aggregateByLabel } from "../usePeriodData"
import { GoalsEditPanel } from "./GoalsEditPanel"
import { meterFromProgress, StageMeter } from "./StageMeter"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  goalsByName: Map<string, number | null>
  goalRows: CategoryGoalRow[]
  canEditGoals: boolean
  onGoalCommit: (
    row: CategoryGoalRow,
    next: number | null,
  ) => Promise<string | null>
  monthBudgetsByKey: Map<string, number | null>
  monthBudgetRows: Map<string, MonthBudgetRow>
  canEditMonthBudget: boolean
  onMonthBudgetCommit: (
    key: string,
    page: MonthBudgetRow["page"] | null,
    next: number | null,
  ) => Promise<string | null>
  /** Period + lookback gastos for autoBudget / pace. */
  gastosForBudget: MoneyRow[]
  /** Lookback query state; the auto budget is unknown while loading. */
  lookbackStatus: "loading" | "ready" | "partial"
}

function dayCount(start: string, endExclusive: string): number {
  const [y1, m1, d1] = start.split("-").map(Number)
  const [y2, m2, d2] = endExclusive.split("-").map(Number)
  return Math.max(
    0,
    Math.round(
      (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
    ),
  )
}

export function MonthSpotCard({
  period,
  gastos,
  entradas,
  goalsByName,
  goalRows,
  canEditGoals,
  onGoalCommit,
  monthBudgetsByKey,
  monthBudgetRows,
  canEditMonthBudget,
  onMonthBudgetCommit,
  gastosForBudget,
  lookbackStatus,
}: Props) {
  const calculating = lookbackStatus === "loading"
  const [editing, setEditing] = useState(false)
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const today = todayParts()
  const chunks = monthChunks(range)
  const multi = period.mode !== "month" && chunks.length > 1

  const isCurrentMonth =
    period.mode === "month" &&
    period.year === today.year &&
    period.month === today.month

  const dayTotal =
    period.mode === "month" ? daysInMonth(period.year, period.month) : 0
  const dayNow = isCurrentMonth
    ? today.day
    : period.mode === "month" &&
        (period.year < today.year ||
          (period.year === today.year && period.month < today.month))
      ? dayTotal
      : 0

  const closedMonths = multi
    ? chunks.filter((c) => {
        const [y, m] = c.start.split("-").map(Number)
        return (
          y < today.year ||
          (y === today.year && m < today.month) ||
          (y === today.year && m === today.month)
        )
      }).length
    : 0

  const meterTotal = multi ? chunks.length : 4
  const meterFilled = multi
    ? meterFromProgress(closedMonths, chunks.length)
    : meterFromProgress(isCurrentMonth ? today.day : dayNow, dayTotal || 1)
  const continuous = multi && chunks.length > 6

  const inTotal = sum(entradas.map((r) => r.valor))
  const outTotal = sum(gastos.map((r) => r.valor))
  const saldo = inTotal - outTotal
  const taxa = inTotal > 0 ? saldo / inTotal : Number.NaN

  const budgetInfo = useMemo(() => {
    let budget = 0
    let unbudgetedIncl = 0
    let modes = new Set<"auto" | "manual">()
    let cats: { name: string; avg: number }[] = []
    for (const c of chunks) {
      const key = c.start.slice(0, 7)
      const resolved = resolveMonthBudget(
        key,
        goalsByName,
        gastosForBudget,
        monthBudgetsByKey.get(key),
      )
      budget += resolved.budget
      unbudgetedIncl += resolved.unbudgetedAvg
      modes.add(resolved.mode)
      if (cats.length === 0) cats = resolved.unbudgetedCats
    }
    const mode =
      modes.size === 1
        ? ([...modes][0] as "auto" | "manual")
        : modes.has("manual")
          ? ("mixed" as const)
          : ("auto" as const)
    return { budget, unbudgetedIncl, mode, cats }
  }, [chunks, goalsByName, gastosForBudget, monthBudgetsByKey])

  const budget = budgetInfo.budget
  const todayKey = ymd(today.year, today.month, today.day)
  const inProgress = todayKey >= range.start && todayKey < range.endExclusive
  const daysTotal = dayCount(range.start, range.endExclusive)
  const daysLeft = inProgress ? dayCount(todayKey, range.endExclusive) : 0
  const elapsed = inProgress ? (daysTotal - daysLeft + 1) / daysTotal : 1
  const available = budget - outTotal
  const perDay = daysLeft > 0 ? available / daysLeft : 0

  const monthKeyStr =
    period.mode === "month" ? monthKey(period.year, period.month) : null

  const profile = useMemo(() => {
    if (!monthKeyStr) return null
    return paceProfile(gastosForBudget, monthKeyStr)
  }, [gastosForBudget, monthKeyStr])

  const paceTarget = useMemo(() => {
    if (!inProgress || budget <= 0) return 0
    if (profile && dayNow > 0) {
      return paceAtDay(budget, profile, dayNow - 1)
    }
    return budget * elapsed
  }, [inProgress, budget, profile, dayNow, elapsed])

  const abovePace =
    inProgress && outTotal > paceTarget ? outTotal - paceTarget : 0
  const onPace = abovePace <= 0
  const overBudget = budget > 0 && outTotal > budget
  const fillPct =
    budget > 0
      ? overBudget
        ? 100
        : Math.min(100, (outTotal / budget) * 100)
      : 0
  const markerPct =
    inProgress && budget > 0
      ? Math.min(100, (paceTarget / budget) * 100)
      : null

  const headLeft = multi
    ? `${label} · ${chunks.length} meses`
    : isCurrentMonth
      ? `${label} · em curso`
      : label

  const dayLabel =
    !multi && period.mode === "month" && dayTotal > 0
      ? `${String(isCurrentMonth ? today.day : dayNow).padStart(2, "0")}/${String(dayTotal).padStart(2, "0")}`
      : multi
        ? `${closedMonths}/${chunks.length}`
        : null

  const kicker = multi ? "Saldo do período" : "Saldo do mês"
  const availKicker = inProgress
    ? available < 0
      ? "Acima do orçamento"
      : multi
        ? "Disponível até ao fim do período"
        : "Disponível até ao fim do mês"
    : "Resultado do orçamento"

  const spentByName = useMemo(() => {
    const map = new Map<string, number>()
    for (const b of aggregateByLabel(gastos)) map.set(b.name, b.total)
    return map
  }, [gastos])

  const monthResolved =
    monthKeyStr != null
      ? resolveMonthBudget(
          monthKeyStr,
          goalsByName,
          gastosForBudget,
          monthBudgetsByKey.get(monthKeyStr),
        )
      : null

  const modeWord =
    budgetInfo.mode === "manual"
      ? "manual"
      : budgetInfo.mode === "mixed"
        ? "misto"
        : "auto"

  const metaBudgetLine = [
    `orçamento ${formatEuro(budget)}`,
    modeWord,
    budgetInfo.unbudgetedIncl > 0
      ? `inclui ~${formatEuro(budgetInfo.unbudgetedIncl)} sem objetivo`
      : null,
    lookbackStatus === "partial"
      ? "média calculada com dados incompletos"
      : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <article className="spot-card">
      <header className="ledger-spec">
        <span className="spec-left mono">
          <i
            className={`wp-dot led-${isCurrentMonth || multi ? "mid" : "off"}`}
            aria-hidden
          />
          {headLeft}
        </span>
        {dayLabel ? (
          <span className="spec-right mono">
            <StageMeter
              filled={meterFilled}
              total={meterTotal}
              continuous={continuous}
              tone="near"
            />
            <span>{dayLabel}</span>
          </span>
        ) : null}
      </header>

      <div className="spot-body">
        <div className="spot-main">
          <p className="spot-kicker mono">{kicker}</p>
          <p className={`spot-saldo ${saldoClass(saldo)}`}>
            {formatEuro(saldo)}
          </p>
          <dl className="spot-stats">
            <div>
              <dt>Entradas</dt>
              <dd className="mono good-text">{formatEuro(inTotal)}</dd>
            </div>
            <div>
              <dt>Saídas</dt>
              <dd className="mono">{formatEuro(outTotal)}</dd>
            </div>
            <div>
              <dt>Poupança</dt>
              <dd className={`mono ${taxaClass(taxa)}`}>
                {formatPercent(taxa)}
              </dd>
            </div>
          </dl>
        </div>

        {budget > 0 || sumMonthlyGoals(goalsByName) > 0 || editing ? (
          <div className="spot-avail">
            <div className="spot-avail-head">
              <p className="spot-kicker mono">{availKicker}</p>
              <button
                type="button"
                className="edit-goals-btn"
                onClick={() => setEditing((v) => !v)}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path
                    d="M8.5 1.5l2 2L4 10H2V8L8.5 1.5z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>
                {editing ? "Fechar" : "Editar objetivos"}
              </button>
            </div>
            <p
              className={`spot-avail-value ${
                calculating
                  ? "muted"
                  : available < 0
                    ? "bad-text"
                    : onPace
                      ? "good-text"
                      : ""
              }`}
              title={calculating ? undefined : metaBudgetLine}
            >
              {calculating
                ? "—"
                : available < 0 && inProgress
                  ? formatEuroAbs(available)
                  : formatEuro(available)}
            </p>
            {calculating ? (
              <p className="spot-meta-1 mono muted">a calcular…</p>
            ) : inProgress ? (
              abovePace > 0 ? (
                <p className="spot-meta-1 bad-text mono">
                  {formatEuroWhole(abovePace)} acima do ritmo
                </p>
              ) : available > 0 ? (
                <p className="spot-meta-1 mono muted">
                  ≈ {formatEuroWhole(perDay)}/dia · {daysLeft}{" "}
                  {daysLeft === 1 ? "dia" : "dias"}
                </p>
              ) : (
                <p className="spot-meta-1 mono muted">
                  {formatEuro(outTotal)} de {formatEuro(budget)}
                </p>
              )
            ) : (
              <p className="spot-meta-1 mono muted">
                {formatEuro(outTotal)} de {formatEuro(budget)}
              </p>
            )}
            <div className="budget-bar" hidden={calculating}>
              <div className="budget-track">
                {fillPct > 0 ? (
                  <span
                    className={
                      abovePace > 0 || overBudget
                        ? "budget-fill is-bad"
                        : "budget-fill"
                    }
                    style={{ width: `${fillPct}%` }}
                  />
                ) : null}
                {markerPct != null ? (
                  <span
                    className="budget-marker"
                    style={{ left: `${markerPct}%` }}
                  />
                ) : null}
              </div>
              <div className="budget-bar-legend mono muted">
                <span>{formatEuro(outTotal)} gastos</span>
                <span>{formatEuro(budget)} orçamento</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {editing ? (
        <GoalsEditPanel
          categories={goalRows}
          spentByName={spentByName}
          canEditGoals={canEditGoals}
          onGoalCommit={onGoalCommit}
          unbudgetedCats={budgetInfo.cats}
          budgetSummary={metaBudgetLine}
          monthBudget={
            monthKeyStr && monthResolved
              ? {
                  key: monthKeyStr,
                  auto: monthResolved.auto,
                  manual: monthBudgetsByKey.get(monthKeyStr) ?? null,
                  row: monthBudgetRows.get(monthKeyStr) ?? null,
                  canEdit: canEditMonthBudget,
                  onCommit: (next) =>
                    onMonthBudgetCommit(
                      monthKeyStr,
                      monthBudgetRows.get(monthKeyStr)?.page ?? null,
                      next,
                    ),
                }
              : undefined
          }
        />
      ) : null}
    </article>
  )
}

export function shortMonthLabel(period: PeriodState): string {
  if (period.mode === "month") {
    return `${MONTHS_PT_LONG[period.month - 1]} ${period.year}`
  }
  if (period.mode === "quarter") {
    return `T${quarterOf(period.month)} ${period.year}`
  }
  return rangeLabel(period, resolveRange(period))
}

export function shortMonthAbbr(year: number, month: number): string {
  return `${MONTHS_PT_SHORT[month - 1]} ${year}`
}
