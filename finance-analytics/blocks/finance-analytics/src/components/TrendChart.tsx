import { useMemo, useRef, useState, type MouseEvent } from "react"
import { formatEuro } from "../format"
import {
  daysInMonth,
  rangeLabel,
  resolveRange,
  todayParts,
  ymd,
} from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  budgetMonthly: number
  sectionIndex?: string
}

const W = 720
const H = 260
const PAD = { t: 18, r: 96, b: 36, l: 56 }

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = Math.max(1, max - min)
  const raw = span / Math.max(1, count - 1)
  const pow = 10 ** Math.floor(Math.log10(raw))
  const niceSteps = [1, 2, 2.5, 5, 10]
  const step =
    niceSteps.map((n) => n * pow).find((s) => s >= raw) ?? pow * 10
  const start = Math.floor(min / step) * step
  const ticks: number[] = []
  for (
    let v = start;
    v <= max + step * 0.01 && ticks.length < count + 2;
    v += step
  ) {
    ticks.push(v)
  }
  while (ticks.length < 4) ticks.push((ticks[ticks.length - 1] ?? 0) + step)
  return ticks.slice(0, Math.max(4, Math.min(ticks.length, 5)))
}

function formatAxis(n: number): string {
  const sign = n < 0 ? "−" : ""
  const abs = Math.abs(Math.round(n))
  return `${sign}${String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`
}

export function TrendChart({
  period,
  gastos,
  entradas,
  budgetMonthly,
  sectionIndex = "03",
}: Props) {
  const { points, grain } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const [hover, setHover] = useState<number | null>(null)
  const [tipPos, setTipPos] = useState({ x: 0, y: 0 })
  const wrapRef = useRef<HTMLDivElement>(null)
  const today = todayParts()
  const todayKey = ymd(today.year, today.month, today.day)
  const isMonthGrain = grain === "day" || period.mode === "month"

  const dayTotal =
    period.mode === "month" ? daysInMonth(period.year, period.month) : 31
  const budgetTotal = budgetMonthly

  const geometry = useMemo(() => {
    const n = points.length
    if (!n) return null
    const innerW = W - PAD.l - PAD.r
    const innerH = H - PAD.t - PAD.b
    const xAt = (i: number) =>
      PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)

    if (isMonthGrain) {
      const saidasCum = points.map((p) => p.saidasCum)
      const maxS = Math.max(
        budgetTotal || 1,
        ...saidasCum,
        1,
      )
      const ticks = niceTicks(0, maxS * 1.05, 4)
      const yTop = Math.max(maxS * 1.05, ticks[ticks.length - 1] ?? maxS)
      const yAt = (v: number) =>
        PAD.t + innerH - (v / Math.max(1e-6, yTop)) * innerH
      const paceAt = (i: number) => {
        const dayNum = i + 1
        return budgetTotal > 0 ? (dayNum / dayTotal) * budgetTotal : 0
      }
      const line = points
        .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.saidasCum).toFixed(1)}`)
        .join(" ")
      const paceLine = points
        .map((_, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(paceAt(i)).toFixed(1)}`)
        .join(" ")
      const last = points[n - 1]
      const paceNow = paceAt(n - 1)
      const delta = last.saidasCum - paceNow
      const todayIdx = points.findIndex((p) => p.key === todayKey)
      // Area above pace
      const areaParts: string[] = []
      for (let i = 0; i < n; i++) {
        const s = points[i].saidasCum
        const p = paceAt(i)
        if (s > p) {
          const x = xAt(i)
          if (areaParts.length === 0) {
            areaParts.push(`M${x.toFixed(1)} ${yAt(p).toFixed(1)}`)
          }
          areaParts.push(`L${x.toFixed(1)} ${yAt(s).toFixed(1)}`)
        }
      }
      // close area back along pace
      for (let i = n - 1; i >= 0; i--) {
        if (points[i].saidasCum > paceAt(i)) {
          areaParts.push(
            `L${xAt(i).toFixed(1)} ${yAt(paceAt(i)).toFixed(1)}`,
          )
        }
      }
      if (areaParts.length) areaParts.push("Z")
      return {
        mode: "pace" as const,
        ticks,
        yAt,
        xAt,
        line,
        paceLine,
        area: areaParts.join(" "),
        n,
        innerW,
        todayIdx,
        lastCum: last.saidasCum,
        budgetTotal,
        delta,
        paceNow,
      }
    }

    // Multi-month: dual bars + monthly saldo line
    const flows = points.flatMap((p) => [p.entradas, p.saidas])
    const saldos = points.map((p) => p.saldo)
    const minY = Math.min(0, ...saldos)
    const maxY = Math.max(1, ...flows, ...saldos) * 1.08
    const ticks = niceTicks(minY, maxY, 4)
    const yTop = Math.max(maxY, ticks[ticks.length - 1] ?? maxY)
    const yAt = (v: number) =>
      PAD.t + innerH - ((v - minY) / Math.max(1e-6, yTop - minY)) * innerH
    const groupW = innerW / n
    const barW = groupW * 0.4
    const line = points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.saldo).toFixed(1)}`)
      .join(" ")
    return {
      mode: "months" as const,
      ticks,
      yAt,
      xAt,
      line,
      n,
      innerW,
      groupW,
      barW,
      lastSaldo: points[n - 1]?.saldo ?? 0,
      minY,
    }
  }, [points, isMonthGrain, budgetTotal, dayTotal, todayKey])

  const tip = hover != null ? points[hover] : null
  const note = isMonthGrain
    ? "Saídas acumuladas vs ritmo do orçamento."
    : `Entradas, saídas e saldo por mês · ${label}`

  function onMove(e: MouseEvent, i: number) {
    setHover(i)
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return
    setTipPos({
      x: Math.min(rect.width - 160, Math.max(56, e.clientX - rect.left)),
      y: Math.max(8, e.clientY - rect.top - 8),
    })
  }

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

      {points.length === 0 || !geometry ? (
        <p className="empty">Sem dados neste período.</p>
      ) : (
        <div className="trend-wrap">
          <div className="chart-legend">
            {isMonthGrain ? (
              <>
                <span>
                  <i className="swatch line data" /> Saídas acum.
                </span>
                <span>
                  <i className="swatch dash" /> Ritmo orçamento
                </span>
                <span>
                  <i className="swatch dot good" /> Entradas
                </span>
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
            className="trend-chart"
            ref={wrapRef}
            onMouseLeave={() => setHover(null)}
          >
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tendência">
              {geometry.ticks.map((t) => (
                <g key={t}>
                  <line
                    className="chart-grid"
                    x1={PAD.l}
                    x2={W - PAD.r}
                    y1={geometry.yAt(t)}
                    y2={geometry.yAt(t)}
                  />
                  <text
                    className="chart-y mono"
                    x={PAD.l - 8}
                    y={geometry.yAt(t) + 3}
                    textAnchor="end"
                  >
                    {formatAxis(t)}
                  </text>
                </g>
              ))}

              {geometry.mode === "pace" ? (
                <>
                  {geometry.area ? (
                    <path className="pace-over-fill" d={geometry.area} />
                  ) : null}
                  <path className="pace-line" d={geometry.paceLine} />
                  <path className="saidas-cum-line" d={geometry.line} />
                  {geometry.todayIdx >= 0 ? (
                    <g>
                      <line
                        className="today-line"
                        x1={geometry.xAt(geometry.todayIdx)}
                        x2={geometry.xAt(geometry.todayIdx)}
                        y1={PAD.t}
                        y2={H - PAD.b}
                      />
                      <text
                        className="today-label mono"
                        x={geometry.xAt(geometry.todayIdx) + 4}
                        y={PAD.t + 10}
                      >
                        hoje
                      </text>
                    </g>
                  ) : null}
                  {points.map((p, i) =>
                    p.entradas > 0 ? (
                      <circle
                        key={`in-${p.key}`}
                        className="entrada-mark"
                        cx={geometry.xAt(i)}
                        cy={H - PAD.b}
                        r={3}
                      />
                    ) : null,
                  )}
                  {points.map((p, i) => (
                    <rect
                      key={`hit-${p.key}`}
                      className="hit"
                      x={geometry.xAt(i) - geometry.innerW / geometry.n / 2}
                      y={PAD.t}
                      width={geometry.innerW / geometry.n}
                      height={H - PAD.t - PAD.b}
                      onMouseMove={(e) => onMove(e, i)}
                    />
                  ))}
                  <text
                    className="pace-end mono"
                    x={geometry.xAt(geometry.n - 1) + 8}
                    y={geometry.yAt(geometry.lastCum)}
                  >
                    <tspan x={geometry.xAt(geometry.n - 1) + 8} dy="0">
                      {formatEuro(geometry.lastCum)} de{" "}
                      {formatEuro(geometry.budgetTotal)}
                    </tspan>
                    <tspan
                      x={geometry.xAt(geometry.n - 1) + 8}
                      dy="14"
                      className={
                        geometry.delta > 0 ? "bad-text" : "good-text"
                      }
                      fill={
                        geometry.delta > 0
                          ? "var(--bad-text)"
                          : "var(--good-text)"
                      }
                    >
                      {geometry.delta > 0 ? "+" : ""}
                      {formatEuro(geometry.delta)}{" "}
                      {geometry.delta > 0
                        ? "acima do ritmo"
                        : "abaixo do ritmo"}
                    </tspan>
                  </text>
                </>
              ) : (
                <>
                  {points.map((p, i) => {
                    const x = geometry.xAt(i)
                    const base = geometry.yAt(0)
                    const ye = geometry.yAt(p.entradas)
                    const ys = geometry.yAt(p.saidas)
                    const half = geometry.barW / 2
                    return (
                      <g key={p.key}>
                        <rect
                          className="day-bar in"
                          x={x - geometry.barW - 1}
                          y={Math.min(ye, base)}
                          width={geometry.barW * 0.9}
                          height={Math.max(1, Math.abs(base - ye))}
                        />
                        <rect
                          className="day-bar out"
                          x={x + 1}
                          y={Math.min(ys, base)}
                          width={geometry.barW * 0.9}
                          height={Math.max(1, Math.abs(base - ys))}
                        />
                        <circle
                          className={
                            p.saldo >= 0 ? "saldo-dot good" : "saldo-dot bad"
                          }
                          cx={x}
                          cy={geometry.yAt(p.saldo)}
                          r={3}
                        />
                        <rect
                          className="hit"
                          x={x - half * 2}
                          y={PAD.t}
                          width={geometry.groupW}
                          height={H - PAD.t - PAD.b}
                          onMouseMove={(e) => onMove(e, i)}
                        />
                      </g>
                    )
                  })}
                  <path className="saldo-line" d={geometry.line} />
                  <text
                    className={
                      geometry.lastSaldo >= 0
                        ? "saldo-end mono good-text"
                        : "saldo-end mono bad-text"
                    }
                    fill={
                      geometry.lastSaldo >= 0
                        ? "var(--good-text)"
                        : "var(--bad-text)"
                    }
                    x={geometry.xAt(geometry.n - 1) + 8}
                    y={geometry.yAt(geometry.lastSaldo) + 4}
                  >
                    {formatEuro(geometry.lastSaldo)}
                  </text>
                </>
              )}

              {points.map((p, i) =>
                i % Math.ceil(points.length / 8) === 0 ||
                i === points.length - 1 ? (
                  <text
                    key={`t-${p.key}`}
                    className="chart-tick mono"
                    x={geometry.xAt(i)}
                    y={H - 12}
                    textAnchor="middle"
                  >
                    {p.label}
                  </text>
                ) : null,
              )}
            </svg>

            {tip && hover != null ? (
              <div
                className="trend-tip mono"
                style={{ left: tipPos.x, top: tipPos.y }}
              >
                <div>{tip.tipLabel}</div>
                {isMonthGrain ? (
                  <>
                    <div>
                      <i className="swatch line data" /> Saídas{" "}
                      {formatEuro(tip.saidasCum)}
                    </div>
                    <div>
                      <i className="swatch dot good" /> Entradas{" "}
                      {formatEuro(tip.entradas)}
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <i className="swatch bar good" /> Entradas{" "}
                      {formatEuro(tip.entradas)}
                    </div>
                    <div>
                      <i className="swatch bar data" /> Saídas{" "}
                      {formatEuro(tip.saidas)}
                    </div>
                    <div>
                      <i className="swatch line data" /> Saldo{" "}
                      {formatEuro(tip.saldo)}
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}
