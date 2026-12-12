import { useMemo } from "react"
import { formatEuro, formatPercent, sum } from "../format"
import {
  daysInMonth,
  MONTHS_PT,
  rangeLabel,
  resolveRange,
  todayParts,
} from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { meterFromProgress, StageMeter } from "./StageMeter"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
}

const SW = 220
const SH = 72
const PAD = 8

export function MonthSpotCard({ period, gastos, entradas }: Props) {
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const today = todayParts()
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
      : period.mode === "month"
        ? 0
        : 0

  const meterFilled = meterFromProgress(
    isCurrentMonth ? today.day : dayNow,
    dayTotal || 1,
  )

  const inTotal = sum(entradas.map((r) => r.valor))
  const outTotal = sum(gastos.map((r) => r.valor))
  const saldo = inTotal - outTotal
  const taxa = inTotal > 0 ? saldo / inTotal : Number.NaN

  const { points } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )

  const spark = useMemo(() => {
    if (points.length === 0) return null
    const vals = points.map((p) => p.saldo)
    const min = Math.min(0, ...vals)
    const max = Math.max(1, ...vals)
    const innerW = SW - PAD * 2
    const innerH = SH - PAD * 2
    const xAt = (i: number) =>
      PAD + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
    const yAt = (v: number) =>
      PAD + innerH - ((v - min) / Math.max(1e-6, max - min)) * innerH
    const d = points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.saldo).toFixed(1)}`)
      .join(" ")
    return { d }
  }, [points])

  const headLeft = isCurrentMonth
    ? `${label.toUpperCase()} · EM CURSO`
    : label.toUpperCase()

  const dayLabel =
    period.mode === "month" && dayTotal > 0
      ? `${String(isCurrentMonth ? today.day : dayNow).padStart(2, "0")}/${String(dayTotal).padStart(2, "0")}`
      : null

  return (
    <article className="spot-card">
      <header className="ledger-spec">
        <span className="spec-left mono">
          <i
            className={`wp-dot led-${isCurrentMonth ? "mid" : "off"}`}
            aria-hidden
          />
          {headLeft}
        </span>
        {dayLabel ? (
          <span className="spec-right mono">
            <StageMeter filled={meterFilled} />
            <span>{dayLabel}</span>
          </span>
        ) : null}
      </header>

      <div className="spot-body">
        <div className="spot-main">
          <p className="spot-kicker mono">Saldo do mês</p>
          <p className="spot-saldo">{formatEuro(saldo)}</p>
          <p className="spot-proof mono">
            <span>
              entradas <span className="teal">{formatEuro(inTotal)}</span>
            </span>
            <span className="sep">·</span>
            <span>saídas {formatEuro(outTotal)}</span>
            <span className="sep">·</span>
            <span>poupança {formatPercent(taxa)}</span>
          </p>
        </div>

        <div className="spot-bay">
          <p className="bay-head mono">Saldo · acumulado</p>
          {spark ? (
            <svg
              className="spark"
              viewBox={`0 0 ${SW} ${SH}`}
              role="img"
              aria-label="Sparkline do saldo"
            >
              <path className="spark-line" d={spark.d} />
            </svg>
          ) : (
            <p className="empty bay-empty">Sem série.</p>
          )}
        </div>
      </div>
    </article>
  )
}

/** Short month label for empty-state copy. */
export function shortMonthLabel(period: PeriodState): string {
  if (period.mode === "month") {
    return `${MONTHS_PT[period.month - 1]} ${period.year}`
  }
  return rangeLabel(period, resolveRange(period))
}
