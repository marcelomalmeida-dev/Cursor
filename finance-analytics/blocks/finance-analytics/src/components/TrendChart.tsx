import { useMemo, useState, type MouseEvent, type ReactNode } from "react"
import {
  areaAbove,
  crisp,
  formatAxisCompact,
  niceScale,
  roundedTopBar,
} from "../chartScale"
import { formatEuro } from "../format"
import {
  daysInMonth,
  MONTHS_PT,
  monthChunks,
  rangeLabel,
  resolveRange,
} from "../period"
import {
  buildTrendSeries,
  splitByGoal,
  sumValor,
  type TrendPoint,
} from "../trend"
import type { MoneyRow, PeriodState } from "../types"
import { useChartSize } from "../useChartSize"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  budgetMonthly: number
  goalsByName: Map<string, number | null>
  sectionIndex?: string
}

const H = 220
const PAD = { t: 16, r: 96, b: 28, l: 44 }
const TIP_W = 196

/** "2026-12-12" → "12 dez" */
function dayTip(key: string): string {
  const [, m, d] = key.split("-").map(Number)
  return `${d} ${MONTHS_PT[m - 1]}`
}

/** Number of calendar days in [start, endExclusive). */
function dayCount(start: string, endExclusive: string): number {
  const [y1, m1, d1] = start.split("-").map(Number)
  const [y2, m2, d2] = endExclusive.split("-").map(Number)
  const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)
  return Math.max(1, Math.round(ms / 86_400_000))
}

export function TrendChart({
  period,
  gastos,
  entradas,
  budgetMonthly,
  goalsByName,
  sectionIndex = "03",
}: Props) {
  const { budgeted, unbudgeted } = useMemo(
    () => splitByGoal(gastos, goalsByName),
    [gastos, goalsByName],
  )
  const unbudgetedTotal = useMemo(() => sumValor(unbudgeted), [unbudgeted])

  // Pace chart uses only budgeted saídas; multi-month bars keep all saídas.
  const { points, grain } = useMemo(() => {
    const chunks = monthChunks(resolveRange(period))
    const seriesGastos =
      period.mode === "month" || chunks.length <= 1 ? budgeted : gastos
    return buildTrendSeries(period, seriesGastos, entradas)
  }, [period, budgeted, gastos, entradas])

  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const isDaily = grain === "day"
  const { ref, width } = useChartSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const note = isDaily
    ? "Saídas com objetivo vs ritmo do orçamento."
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
          <div className="chart-legend mono">
            {isDaily ? (
              <>
                <span>
                  <i className="swatch line data" /> Saídas com objetivo
                </span>
                <span>
                  <i className="swatch dash" /> Ritmo do orçamento
                </span>
                <span>
                  <i className="swatch tri good" /> Entradas
                </span>
                {unbudgetedTotal > 0 ? (
                  <span className="legend-muted">
                    fora do orçamento: {formatEuro(unbudgetedTotal)}
                  </span>
                ) : null}
              </>
            ) : (
              <>
                <span>
                  <i className="swatch bar good" /> Entradas
                </span>
                <span>
                  <i className="swatch bar data" /> Saídas
                </span>
                <span>
                  <i className="swatch line data" /> Saldo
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
                  budget={
                    period.mode === "month"
                      ? budgetMonthly
                      : (budgetMonthly *
                          dayCount(range.start, range.endExclusive)) /
                        daysInMonth(
                          Number(range.start.slice(0, 4)),
                          Number(range.start.slice(5, 7)),
                        )
                  }
                  hover={hover}
                  setHover={setHover}
                />
              ) : (
                <MonthsChart
                  width={width}
                  points={points}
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
  const left = x + 12 + TIP_W > width ? x - 12 - TIP_W : x + 12
  return (
    <div className="trend-tip mono" style={{ left, top: PAD.t, width: TIP_W }}>
      {children}
    </div>
  )
}

/* ---------- Month view: cumulative spend vs budget pace ---------- */

function PaceChart({
  width,
  points,
  fullDays,
  budget,
  hover,
  setHover,
}: ChartProps & { fullDays: number; budget: number }) {
  const innerW = width - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const n = points.length
  const N = Math.max(fullDays, n)
  const xAt = (i: number) => PAD.l + (N === 1 ? innerW / 2 : (i / (N - 1)) * innerW)
  const paceAt = (i: number) => (budget > 0 ? ((i + 1) / N) * budget : 0)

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
  const paceLabelY =
    Math.abs(paceEndY - lastY) < 30 && !isPartial ? paceEndY - 18 : paceEndY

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

  return (
    <>
      <svg width={width} height={H} role="img" aria-label="Saídas acumuladas vs ritmo do orçamento">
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

        {budget > 0 ? (
          <line
            className="pace-line"
            x1={xAt(0)}
            y1={yAt(paceAt(0))}
            x2={xAt(N - 1)}
            y2={paceEndY}
          />
        ) : null}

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
            <text className="today-label" x={lastX} y={PAD.t - 4} textAnchor="middle">
              hoje
            </text>
          </g>
        ) : null}

        <path className="saidas-cum-line" d={line} />

        {points.map((p, i) =>
          p.entradas > 0 ? (
            <path
              key={`in-${p.key}`}
              className="entrada-tri"
              d={`M${xs[i] - 4.5} ${baseY} L${xs[i] + 4.5} ${baseY} L${xs[i]} ${baseY - 8} Z`}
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

        <circle className="line-dot" cx={lastX} cy={lastY} r={3.5} />

        <text className="end-label" x={lastX + 10} y={lastY - 7} dominantBaseline="middle">
          {formatEuro(cum[last])}
        </text>
        {budget > 0 ? (
          <text
            className={`end-label sub ${delta > 0 ? "bad" : "good"}`}
            x={lastX + 10}
            y={lastY + 8}
            dominantBaseline="middle"
          >
            {delta > 0 ? "+" : ""}
            {formatEuro(delta)} {delta > 0 ? "acima" : "abaixo"}
          </text>
        ) : null}

        {budget > 0 && isPartial ? (
          <g className="pace-end-label" transform={`translate(${xAt(N - 1) + 8}, ${paceLabelY})`}>
            <text className="pace-label muted" y={-7} dominantBaseline="middle">
              orçamento
            </text>
            <text className="pace-label" y={7} dominantBaseline="middle">
              {formatEuro(budget)}
            </text>
          </g>
        ) : null}

        {ticksX.map((i) => (
          <text key={`x-${i}`} x={xAt(i)} y={H - 8} textAnchor="middle">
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
              <i className="swatch line data" />
              Saídas com objetivo
            </span>
            <span>{formatEuro(tip.saidasCum)}</span>
          </div>
          {budget > 0 ? (
            <>
              <div className="tip-row">
                <span>
                  <i className="swatch dash" />
                  Ritmo
                </span>
                <span>{formatEuro(paceAt(hover))}</span>
              </div>
              <div
                className={`tip-row ${tip.saidasCum > paceAt(hover) ? "bad-text" : "good-text"}`}
              >
                <span>Diferença</span>
                <span>
                  {tip.saidasCum > paceAt(hover) ? "+" : ""}
                  {formatEuro(tip.saidasCum - paceAt(hover))}
                </span>
              </div>
            </>
          ) : null}
          {tip.entradas > 0 ? (
            <div className="tip-row">
              <span>
                <i className="swatch tri good" />
                Entradas
              </span>
              <span className="good-text">{formatEuro(tip.entradas)}</span>
            </div>
          ) : null}
        </Tip>
      ) : null}
    </>
  )
}

/* ---------- Multi-month view: grouped bars + saldo line ---------- */

function MonthsChart({ width, points, hover, setHover }: ChartProps) {
  const innerW = width - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const n = points.length
  const band = innerW / n
  const cx = (i: number) => PAD.l + band * (i + 0.5)
  const barW = Math.max(4, Math.min(18, band * 0.22))
  const gap = 3

  const flows = points.flatMap((p) => [p.entradas, p.saidas])
  const saldos = points.map((p) => p.saldo)
  const scale = niceScale(Math.min(0, ...saldos), Math.max(1, ...flows, ...saldos))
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

        <text
          className={`end-label ${saldos[last] >= 0 ? "good" : "bad"}`}
          x={cx(last) + Math.max(barW + gap, 10) + 6}
          y={lastY}
          dominantBaseline="middle"
        >
          {formatEuro(saldos[last])}
        </text>

        {points.map((p, i) =>
          i % showEvery === 0 ? (
            <text key={`x-${p.key}`} x={cx(i)} y={H - 8} textAnchor="middle">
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
              <i className="swatch bar good" />
              Entradas
            </span>
            <span>{formatEuro(tip.entradas)}</span>
          </div>
          <div className="tip-row">
            <span>
              <i className="swatch bar data" />
              Saídas
            </span>
            <span>{formatEuro(tip.saidas)}</span>
          </div>
          <div className={`tip-row ${tip.saldo >= 0 ? "good-text" : "bad-text"}`}>
            <span>
              <i className="swatch line data" />
              Saldo
            </span>
            <span>{formatEuro(tip.saldo)}</span>
          </div>
        </Tip>
      ) : null}
    </>
  )
}

