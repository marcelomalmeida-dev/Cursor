import { saldoClass, taxaClass } from "../colors"
import { formatEuro, formatPercent, sum } from "../format"
import {
  daysInMonth,
  MONTHS_PT_LONG,
  MONTHS_PT_SHORT,
  monthChunks,
  quarterOf,
  rangeLabel,
  resolveRange,
  todayParts,
  ymd,
} from "../period"
import { splitByGoal, sumValor } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { meterFromProgress, StageMeter } from "./StageMeter"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  budgetMonthly: number
  goalsByName: Map<string, number | null>
}

/** Number of calendar days in [start, endExclusive). */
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
  budgetMonthly,
  goalsByName,
}: Props) {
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

  const meterFilled = multi
    ? meterFromProgress(closedMonths, chunks.length)
    : meterFromProgress(isCurrentMonth ? today.day : dayNow, dayTotal || 1)

  const inTotal = sum(entradas.map((r) => r.valor))
  const outTotal = sum(gastos.map((r) => r.valor))
  const saldo = inTotal - outTotal
  const taxa = inTotal > 0 ? saldo / inTotal : Number.NaN

  const { budgeted, unbudgeted } = splitByGoal(gastos, goalsByName)
  const budgetedOut = sumValor(budgeted)
  const unbudgetedOut = sumValor(unbudgeted)

  const budget = budgetMonthly * (multi ? chunks.length : 1)
  const todayKey = ymd(today.year, today.month, today.day)
  const inProgress = todayKey >= range.start && todayKey < range.endExclusive
  const daysTotal = dayCount(range.start, range.endExclusive)
  const daysLeft = inProgress ? dayCount(todayKey, range.endExclusive) : 0
  const elapsed = inProgress ? (daysTotal - daysLeft + 1) / daysTotal : 1
  const available = budget - budgetedOut
  const perDay = daysLeft > 0 ? available / daysLeft : 0

  const track = Math.max(budget, budgetedOut, 1)
  const fillPct = (Math.min(budgetedOut, budget) / track) * 100
  const overPct = (Math.max(0, budgetedOut - budget) / track) * 100
  const markerPct = inProgress ? ((budget * elapsed) / track) * 100 : null
  const paceTarget = budget * elapsed
  const abovePace =
    inProgress && budgetedOut > paceTarget ? budgetedOut - paceTarget : 0

  // Until "hoje": --data; above pace marker (still ≤ budget): --bad; over budget: --bad
  const dataPct =
    markerPct != null ? Math.min(fillPct, markerPct) : fillPct
  const paceOverPct =
    markerPct != null ? Math.max(0, fillPct - markerPct) : 0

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
    ? multi
      ? "Disponível até ao fim do período"
      : "Disponível até ao fim do mês"
    : "Resultado do orçamento"

  const barLabel =
    abovePace > 0
      ? `${formatEuro(abovePace)} acima do ritmo`
      : undefined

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
            <StageMeter filled={meterFilled} tone="near" />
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
          <p className="spot-proof mono">
            <span>
              entradas{" "}
              <span className="good-text">{formatEuro(inTotal)}</span>
            </span>
            <span className="sep">·</span>
            <span>
              saídas <span className="data-text">{formatEuro(outTotal)}</span>
            </span>
            <span className="sep">·</span>
            <span>
              poupança{" "}
              <span className={taxaClass(taxa)}>{formatPercent(taxa)}</span>
            </span>
          </p>
        </div>

        {budget > 0 ? (
          <div className="spot-avail">
            <p className="spot-kicker mono">
              {available < 0 && inProgress ? "Acima do orçamento" : availKicker}
            </p>
            <p
              className={`spot-avail-value mono ${available >= 0 ? "good-text" : "bad-text"}`}
            >
              {formatEuro(available)}
            </p>
            <p className="spot-avail-note mono">
              {inProgress && available > 0
                ? `≈ ${formatEuro(perDay)} por dia · ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`
                : `${formatEuro(budgetedOut)} de ${formatEuro(budget)}`}
            </p>
            {unbudgetedOut > 0 ? (
              <p className="spot-avail-extra mono">
                + {formatEuro(unbudgetedOut)} fora do orçamento
              </p>
            ) : null}
            <div
              className="budget-bar"
              title={barLabel}
              aria-label={barLabel}
            >
              <div className="budget-track">
                {dataPct > 0 ? (
                  <span
                    className="budget-fill"
                    style={{ width: `${dataPct}%` }}
                  />
                ) : null}
                {paceOverPct > 0 ? (
                  <span
                    className="budget-pace-over"
                    style={{ left: `${dataPct}%`, width: `${paceOverPct}%` }}
                  />
                ) : null}
                {overPct > 0 ? (
                  <span
                    className="budget-over"
                    style={{
                      left: `${dataPct + paceOverPct}%`,
                      width: `${overPct}%`,
                    }}
                  />
                ) : null}
                {markerPct != null ? (
                  <span
                    className="budget-marker"
                    style={{ left: `${markerPct}%` }}
                  />
                ) : null}
              </div>
              {markerPct != null ? (
                <span
                  className="budget-marker-label mono"
                  style={{ left: `${markerPct}%` }}
                >
                  hoje
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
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
