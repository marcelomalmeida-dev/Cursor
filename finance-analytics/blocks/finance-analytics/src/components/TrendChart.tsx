import { useMemo, useState, type MouseEvent, type ReactNode } from "react"
import {
  areaAbove,
  crisp,
  formatAxisCompact,
  niceScale,
  roundedTopBar,
} from "../chartScale"
import { paceAtDay, paceProfile } from "../autoBudget"
import { formatEuro } from "../format"
import {
  daysInMonth,
  MONTHS_PT,
  monthKey,
  rangeLabel,
  resolveRange,
} from "../period"
import { buildTrendSeries, type TrendPoint } from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { useChartSize } from "../useChartSize"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  /** Period budget (sum of month budgets). */
  budget: number
  /** Lookback + period gastos for habitual pace. */
  gastosForPace?: MoneyRow[]
  /** Per-month budget for months chart ticks. */
  budgetsByKey?: Map<string, number>
  sectionIndex?: string
}

const ENTRADA_BAND = 14
const H = 220
const PAD = { t: 16, r: 96, b: 28 + ENTRADA_BAND, l: 44 }
const TIP_W = 196

function dayTip(key: string): string {
  const [, m, d] = key.split("-").map(Number)
  return `${d} ${MONTHS_PT[m - 1]}`
}

function dayCount(start: string, endExclusive: string): number {
  const [y1, m1, d1] = start.split("-").map(Number)
  const [y2, m2, d2] = endExclusive.split("-").map(Number)
  const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)
  return Math.max(1, Math.round(ms / 86_400_000))
}

function LegendLine({ dashed }: { dashed?: boolean }) {
  return (
    <svg width="14" height="8" aria-hidden className="leg-mark">
      <line
        x1="0"
        y1="4"
        x2="14"
        y2="4"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray={dashed ? "3 2" : undefined}
      />
    </svg>
  )
}

function LegendTri() {
  return (
    <svg width="10" height="8" aria-hidden className="leg-mark good">
      <path d="M5 0 L10 8 L0 8 Z" fill="currentColor" />
    </svg>
  )
}

function LegendBar({ tone }: { tone: "good" | "data" }) {
  return (
    <svg width="10" height="8" aria-hidden className={`leg-mark ${tone}`}>
      <rect x="1" y="1" width="8" height="6" rx="1" fill="currentColor" />
    </svg>
  )
}

export function TrendChart({
  period,
  gastos,
  entradas,
  budget,
  gastosForPace,
  budgetsByKey,
  sectionIndex = "03",
}: Props) {
  const { points, grain } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const isDaily = grain === "day"
  const { ref, width } = useChartSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const profile = useMemo(() => {
    if (period.mode !== "month") return null
    const key = monthKey(period.year, period.month)
    return paceProfile(gastosForPace ?? gastos, key)
  }, [period, gastos, gastosForPace])

  const note = isDaily
    ? "Saídas acumuladas vs ritmo habitual."
    : `Entradas, saídas e saldo por mês · ${label}`

  return (
    <section className="bsec">
      <header className="bsec-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>{sectionIndex}</span>
        </div>
        <div>
          <h2>Tendência</h2>
          <p className="bsec-note">{note}</p>
        </div>
      </header>

      {points.length === 0 ? (
        <p className="empty">Sem dados neste período.</p>
      ) : (
        <div className="trend-wrap">
          <div className="chart-legend">
            {isDaily ? (
              <>
                <span>
                  <LegendLine /> Saídas
                </span>
                <span>
                  <LegendLine dashed /> Ritmo habitual
                </span>
                <span>
                  <LegendTri /> Entradas
                </span>
              </>
            ) : (
              <>
                <span>
                  <LegendBar tone="good" /> Entradas
                </span>
                <span>
                  <LegendBar tone="data" /> Saídas
                </span>
                <span>
                  <LegendLine dashed /> Orçamento
                </span>
                <span>
                  <LegendLine /> Saldo
                </span>
              </>
            )}
          </div>

          <div
            className="trend-chart chart"
            ref={ref}
            style={{ height: H }}
            onMouseLeave={() => setHover(null)}
          >
            {width > 0 ? (
              isDaily ? (
                <PaceChart
                  width={width}
                  points={points}
                  fullDays={
                    period.mode === "month"
                      ? daysInMonth(period.year, period.month)
                      : dayCount(range.start, range.endExclusive)
                  }
                  budget={budget}
                  profile={profile}
                  hover={hover}
                  setHover={setHover}
                />
              ) : (
                <MonthsChart
                  width={width}
                  points={points}
                  budgetsByKey={budgetsByKey}
                  hover={hover}
                  setHover={setHover}
                />
              )
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}

type ChartProps = {
  width: number
  points: TrendPoint[]
  hover: number | null
  setHover: (i: number | null) => void
}

function YAxis({
  ticks,
  yAt,
  x1,
  x2,
}: {
  ticks: number[]
  yAt: (v: number) => number
  x1: number
  x2: number
}) {
  return (
    <g>
      {ticks.map((t) => {
        const y = crisp(yAt(t))
        return (
          <g key={t}>
            <line
              className={t === 0 ? "chart-zero" : "chart-grid"}
              x1={x1}
              x2={x2}
              y1={y}
              y2={y}
              shapeRendering="crispEdges"
            />
            <text
              className="halo"
              x={x1 - 8}
              y={y}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {formatAxisCompact(t)}
            </text>
          </g>
        )
      })}
    </g>
  )
}

function Tip({
  x,
  width,
  children,
}: {
  x: number
  width: number
  children: ReactNode
}) {
  // Prefer opposite side of pointer; never cover the active point
  const preferRight = x + 12 + TIP_W <= width
  const left = preferRight ? x + 12 : Math.max(0, x - 12 - TIP_W)
  return (
    <div className="trend-tip" style={{ left, top: PAD.t, width: TIP_W }}>
      {children}
    </div>
  )
}

function PaceChart({
  width,
  points,
  fullDays,
  budget,
  profile,
  hover,
  setHover,
}: ChartProps & {
  fullDays: number
  budget: number
  profile: number[] | null
}) {
  const plotB = PAD.b - ENTRADA_BAND
  const innerW = width - PAD.l - PAD.r
  const innerH = H - PAD.t - plotB
  const n = points.length
  const N = Math.max(fullDays, n)
  const xAt = (i: number) =>
    PAD.l + (N === 1 ? innerW / 2 : (i / (N - 1)) * innerW)
  const paceAt = (i: number) => {
    if (budget <= 0) return 0
    if (profile && profile.length > 0) return paceAtDay(budget, profile, i)
    return ((i + 1) / N) * budget
  }

  const cum = points.map((p) => p.saidasCum)
  const scale = niceScale(0, Math.max(budget, ...cum, 1))
  const yAt = (v: number) =>
    PAD.t + innerH - ((v - scale.min) / (scale.max - scale.min)) * innerH

  const xs = points.map((_, i) => xAt(i))
  const paces = points.map((_, i) => paceAt(i))
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${xs[i].toFixed(1)} ${yAt(p.saidasCum).toFixed(1)}`)
    .join(" ")
  const over = budget > 0 ? areaAbove(xs, cum, paces, yAt) : ""

  const last = n - 1
  const lastX = xs[last]
  const lastY = yAt(cum[last])
  const delta = cum[last] - paceAt(last)
  const isPartial = n < N
  const baseY = crisp(yAt(0))
  const paceEndY = yAt(paceAt(N - 1))
  const pacePath = Array.from({ length: N }, (_, i) => {
    const x = xAt(i)
    const y = yAt(paceAt(i))
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(" ")

  const ticksX = [0, 7, 14, 21, N - 1].filter(
    (v, i, a) => v < N && a.indexOf(v) === i && (v === N - 1 || N - 1 - v >= 3),
  )

  function onMove(e: MouseEvent<SVGRectElement>) {
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const i = Math.round(((mx - PAD.l) / innerW) * (N - 1))
    setHover(i < 0 ? 0 : i > last ? last : i)
  }

  const tip = hover != null ? points[hover] : null
  const hideEnds = hover != null

  return (
    <>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label="Saídas acumuladas vs ritmo do orçamento"
      >
        {isPartial ? (
          <rect
            className="chart-future"
            x={lastX}
            y={PAD.t}
            width={PAD.l + innerW - lastX}
            height={innerH}
          />
        ) : null}

        <YAxis ticks={scale.ticks} yAt={yAt} x1={PAD.l} x2={PAD.l + innerW} />

        {over ? <path className="pace-over-fill" d={over} /> : null}

        {budget > 0 ? <path className="pace-line" d={pacePath} fill="none" /> : null}

        {isPartial ? (
          <g>
            <line
              className="today-line"
              x1={crisp(lastX)}
              x2={crisp(lastX)}
              y1={PAD.t}
              y2={baseY}
              shapeRendering="crispEdges"
            />
            <text
              className="today-label halo"
              x={lastX}
              y={PAD.t - 4}
              textAnchor="middle"
            >
              hoje
            </text>
          </g>
        ) : null}

        <path className="saidas-cum-line" d={line} />

        {/* Entradas in dedicated band below the axis */}
        {points.map((p, i) =>
          p.entradas > 0 ? (
            <path
              key={`in-${p.key}`}
              className="entrada-tri"
              d={`M${xs[i] - 4.5} ${baseY + 6 + 8} L${xs[i] + 4.5} ${baseY + 6 + 8} L${xs[i]} ${baseY + 6} Z`}
            />
          ) : null,
        )}

        {hover != null ? (
          <g>
            <line
              className="hover-guide"
              x1={crisp(xs[hover])}
              x2={crisp(xs[hover])}
              y1={PAD.t}
              y2={baseY}
              shapeRendering="crispEdges"
            />
            <circle className="line-dot" cx={xs[hover]} cy={yAt(cum[hover])} r={3.5} />
          </g>
        ) : null}

        {!hideEnds ? (
          <>
            <circle className="line-dot" cx={lastX} cy={lastY} r={3.5} />
            <text
              className="end-label halo"
              x={lastX + 10}
              y={lastY}
              dominantBaseline="middle"
            >
              {formatEuro(cum[last])}
            </text>
            {budget > 0 ? (
              <text
                className={`end-label sub halo ${delta > 0 ? "bad" : "good"}`}
                x={lastX + 10}
                y={
                  // Prefer below the end value; flip above if near pace line
                  Math.abs(lastY - paceEndY) < 18 ? lastY - 16 : lastY + 14
                }
                dominantBaseline="middle"
              >
                {delta > 0 ? "+" : ""}
                {formatEuro(delta)} {delta > 0 ? "acima" : "abaixo"}
              </text>
            ) : null}
          </>
        ) : null}

        {budget > 0 && isPartial && !hideEnds ? (
          <g transform={`translate(${xAt(N - 1) + 8}, ${paceEndY})`}>
            <text
              className="pace-label muted halo"
              y={-7}
              dominantBaseline="middle"
            >
              orçamento
            </text>
            <text className="pace-label muted halo" y={7} dominantBaseline="middle">
              {formatEuro(budget)}
            </text>
          </g>
        ) : null}

        {ticksX.map((i) => (
          <text key={`x-${i}`} className="halo" x={xAt(i)} y={H - 8} textAnchor="middle">
            {i + 1}
          </text>
        ))}

        <rect
          className="hit"
          x={PAD.l}
          y={PAD.t}
          width={innerW}
          height={innerH}
          onMouseMove={onMove}
        />
      </svg>

      {tip && hover != null ? (
        <Tip x={xs[hover]} width={width}>
          <div className="tip-head">{dayTip(tip.key)}</div>
          <div className="tip-row">
            <span>
              <LegendLine /> Saídas
            </span>
            <span className="mono">{formatEuro(tip.saidasCum)}</span>
          </div>
          {budget > 0 ? (
            <>
              <div className="tip-row">
                <span>
                  <LegendLine dashed /> Ritmo
                </span>
                <span className="mono">{formatEuro(paceAt(hover))}</span>
              </div>
              <div className="tip-row">
                <span>Diferença</span>
                <span
                  className={`mono ${tip.saidasCum > paceAt(hover) ? "bad-text" : "good-text"}`}
                >
                  {tip.saidasCum > paceAt(hover) ? "+" : ""}
                  {formatEuro(tip.saidasCum - paceAt(hover))}
                </span>
              </div>
            </>
          ) : null}
          {tip.entradas > 0 ? (
            <div className="tip-row">
              <span>
                <LegendTri /> Entradas
              </span>
              <span className="mono good-text">{formatEuro(tip.entradas)}</span>
            </div>
          ) : null}
        </Tip>
      ) : null}
    </>
  )
}

function MonthsChart({
  width,
  points,
  budgetsByKey,
  hover,
  setHover,
}: ChartProps & { budgetsByKey?: Map<string, number> }) {
  const innerW = width - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const n = points.length
  const band = innerW / n
  const cx = (i: number) => PAD.l + band * (i + 0.5)
  const barW = Math.max(4, Math.min(18, band * 0.22))
  const gap = 3

  const flows = points.flatMap((p) => [p.entradas, p.saidas])
  const budgets = points.map((p) => budgetsByKey?.get(p.key) ?? 0)
  const saldos = points.map((p) => p.saldo)
  const scale = niceScale(
    Math.min(0, ...saldos),
    Math.max(1, ...flows, ...saldos, ...budgets),
  )
  const yAt = (v: number) =>
    PAD.t + innerH - ((v - scale.min) / (scale.max - scale.min)) * innerH
  const zeroY = yAt(0)

  const line = points
    .map((p, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)} ${yAt(p.saldo).toFixed(1)}`)
    .join(" ")

  const showEvery = band < 36 ? 3 : 1
  const last = n - 1
  const lastY = Math.min(H - PAD.b - 6, Math.max(PAD.t + 6, yAt(saldos[last])))
  const tip = hover != null ? points[hover] : null
  const hideEnds = hover != null

  function bar(v: number, x: number, cls: string, key: string) {
    const y = yAt(Math.max(0, v))
    const h = Math.abs(yAt(v) - zeroY)
    if (h < 0.5) return null
    return v >= 0 ? (
      <path key={key} className={cls} d={roundedTopBar(x, y, barW, h)} />
    ) : (
      <rect key={key} className={cls} x={x} y={zeroY} width={barW} height={h} />
    )
  }

  return (
    <>
      <svg width={width} height={H} role="img" aria-label="Entradas, saídas e saldo por mês">
        {hover != null ? (
          <rect
            className="hover-band"
            x={PAD.l + band * hover}
            y={PAD.t}
            width={band}
            height={innerH}
          />
        ) : null}

        <YAxis ticks={scale.ticks} yAt={yAt} x1={PAD.l} x2={PAD.l + innerW} />

        {points.map((p, i) => (
          <g key={p.key} shapeRendering="geometricPrecision">
            {bar(p.entradas, cx(i) - barW - gap / 2, "bar-in", `in-${p.key}`)}
            {bar(p.saidas, cx(i) + gap / 2, "bar-out", `out-${p.key}`)}
            {budgets[i] > 0 ? (
              <line
                className={
                  p.saidas > budgets[i] ? "month-budget-tick over" : "month-budget-tick"
                }
                x1={cx(i) + gap / 2 - 1}
                x2={cx(i) + gap / 2 + barW + 1}
                y1={crisp(yAt(budgets[i]))}
                y2={crisp(yAt(budgets[i]))}
                strokeDasharray="3 2"
                shapeRendering="crispEdges"
              />
            ) : null}
          </g>
        ))}

        <line
          className="chart-zero"
          x1={PAD.l}
          x2={PAD.l + innerW}
          y1={crisp(zeroY)}
          y2={crisp(zeroY)}
          shapeRendering="crispEdges"
        />

        <path className="saldo-line" d={line} />

        {points.map((p, i) => (
          <circle
            key={`dot-${p.key}`}
            className={p.saldo >= 0 ? "saldo-dot good" : "saldo-dot bad"}
            cx={cx(i)}
            cy={yAt(p.saldo)}
            r={3.5}
          />
        ))}

        {!hideEnds ? (
          <text
            className={`end-label halo ${saldos[last] >= 0 ? "good" : "bad"}`}
            x={cx(last) + Math.max(barW * 2 + gap, 14) + 10}
            y={lastY}
            dominantBaseline="middle"
          >
            {formatEuro(saldos[last])}
          </text>
        ) : null}

        {points.map((p, i) =>
          i % showEvery === 0 ? (
            <text
              key={`x-${p.key}`}
              className="halo"
              x={cx(i)}
              y={H - 8}
              textAnchor="middle"
            >
              {p.label.split(" ")[0]}
            </text>
          ) : null,
        )}

        {points.map((p, i) => (
          <rect
            key={`hit-${p.key}`}
            className="hit"
            x={PAD.l + band * i}
            y={PAD.t}
            width={band}
            height={innerH}
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>

      {tip && hover != null ? (
        <Tip x={cx(hover)} width={width}>
          <div className="tip-head">{tip.tipLabel}</div>
          <div className="tip-row">
            <span>
              <LegendBar tone="good" /> Entradas
            </span>
            <span className="mono">{formatEuro(tip.entradas)}</span>
          </div>
          <div className="tip-row">
            <span>
              <LegendBar tone="data" /> Saídas
            </span>
            <span className="mono">{formatEuro(tip.saidas)}</span>
          </div>
          <div className="tip-row">
            <span>
              <LegendLine /> Saldo
            </span>
            <span className={`mono ${tip.saldo >= 0 ? "good-text" : "bad-text"}`}>
              {formatEuro(tip.saldo)}
            </span>
          </div>
        </Tip>
      ) : null}
    </>
  )
}
