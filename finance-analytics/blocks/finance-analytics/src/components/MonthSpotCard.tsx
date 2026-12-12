import { useMemo } from "react"
import { saldoClass, taxaClass } from "../colors"
import { formatEuro, formatPercent, sum } from "../format"
import {
  daysInMonth,
  MONTHS_PT,
  monthChunks,
  quarterOf,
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
  budgetMonthly: number
}

const SW = 240
const SH = 80
const PAD = 8

export function MonthSpotCard({
  period,
  gastos,
  entradas,
  budgetMonthly,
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
          y < today.year || (y === today.year && m < today.month) ||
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

  const { points, grain } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )

  const spark = useMemo(() => {
    if (points.length === 0) return null
    const innerW = SW - PAD * 2
    const innerH = SH - PAD * 2
    const xAt = (i: number) =>
      PAD +
      (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)

    if (grain === "day") {
      const vals = points.map((p) => p.saidasCum)
      const budget = budgetMonthly
      const max = Math.max(budget || 1, ...vals, 1)
      const yAt = (v: number) =>
        PAD + innerH - (v / max) * innerH
      const d = points
        .map(
          (p, i) =>
            `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.saidasCum).toFixed(1)}`,
        )
        .join(" ")
      const pace = points
        .map((_, i) => {
          const dayNum = i + 1
          const v = budget > 0 ? (dayNum / (dayTotal || points.length)) * budget : 0
          return `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`
        })
        .join(" ")
      return { d, pace, mode: "pace" as const }
    }

    const vals = points.flatMap((p) => [p.entradas, p.saidas, p.saldo])
    const min = Math.min(0, ...vals)
    const max = Math.max(1, ...vals)
    const yAt = (v: number) =>
      PAD + innerH - ((v - min) / Math.max(1e-6, max - min)) * innerH
    const d = points
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.saldo).toFixed(1)}`,
      )
      .join(" ")
    return { d, pace: null, mode: "months" as const, xAt, yAt, points }
  }, [points, grain, budgetMonthly, dayTotal])

  const headLeft = multi
    ? `${label.toUpperCase()} · ${chunks.length} MESES`
    : isCurrentMonth
      ? `${label.toUpperCase()} · EM CURSO`
      : label.toUpperCase()

  const dayLabel =
    !multi && period.mode === "month" && dayTotal > 0
      ? `${String(isCurrentMonth ? today.day : dayNow).padStart(2, "0")}/${String(dayTotal).padStart(2, "0")}`
      : multi
        ? `${closedMonths}/${chunks.length}`
        : null

  const kicker = multi ? "Saldo do período" : "Saldo do mês"
  const bayHead = multi ? "Meses · saldo" : "Saídas · ritmo"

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
            <StageMeter filled={meterFilled} />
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

        <div className="spot-bay">
          <p className="bay-head mono">{bayHead}</p>
          {spark ? (
            <svg
              className="spark"
              viewBox={`0 0 ${SW} ${SH}`}
              role="img"
              aria-label="Mini gráfico"
            >
              {spark.pace ? (
                <path className="spark-pace" d={spark.pace} />
              ) : null}
              <path className="spark-line" d={spark.d} />
              {spark.mode === "months" && spark.points
                ? spark.points.map((p, i) => (
                    <circle
                      key={p.key}
                      className={p.saldo >= 0 ? "spark-dot good" : "spark-dot bad"}
                      cx={spark.xAt!(i)}
                      cy={spark.yAt!(p.saldo)}
                      r={2.5}
                    />
                  ))
                : null}
            </svg>
          ) : (
            <p className="empty bay-empty">Sem série.</p>
          )}
        </div>
      </div>
    </article>
  )
}

export function shortMonthLabel(period: PeriodState): string {
  if (period.mode === "month") {
    return `${MONTHS_PT[period.month - 1]} ${period.year}`
  }
  if (period.mode === "quarter") {
    return `T${quarterOf(period.month)} ${period.year}`
  }
  return rangeLabel(period, resolveRange(period))
}
