import { useMemo, useState } from "react"
import { formatEuro } from "../format"
import {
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
  sectionIndex?: string
}

const W = 720
const H = 248
const PAD = { t: 16, r: 72, b: 36, l: 56 }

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
  sectionIndex = "03",
}: Props) {
  const { points, grain } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const [hover, setHover] = useState<number | null>(null)
  const today = todayParts()
  const todayKey = ymd(today.year, today.month, today.day)

  const geometry = useMemo(() => {
    const n = points.length
    if (!n) return null
    const saldos = points.map((p) => p.saldo)
    const saidas = points.map((p) => p.saidas)
    const minS = Math.min(0, ...saldos)
    const maxS = Math.max(1, ...saldos)
    const maxSaida = Math.max(1, ...saidas)
    const minY = Math.min(minS, 0)
    const maxY = maxS * 1.08
    const ticks = niceTicks(minY, maxY, 4)
    const yTop = Math.max(maxY, ticks[ticks.length - 1] ?? maxY)
    const innerW = W - PAD.l - PAD.r
    const innerH = H - PAD.t - PAD.b
    const yAt = (v: number) =>
      PAD.t + innerH - ((v - minY) / Math.max(1e-6, yTop - minY)) * innerH
    const xAt = (i: number) =>
      PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)
    const barW = Math.max(2, Math.min(8, (innerW / n) * 0.35))
    const saidaTop = PAD.t + innerH * 0.7
    const saidaH = innerH * 0.3
    const saidaBase = saidaTop + saidaH
    const saidaY = (v: number) => saidaBase - (v / maxSaida) * saidaH
    const line = points
      .map((p, i) => {
        const x = xAt(i)
        const y = yAt(p.saldo)
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(" ")
    const todayIdx = points.findIndex((p) => p.key === todayKey)
    return {
      ticks,
      yAt,
      xAt,
      barW,
      line,
      n,
      innerW,
      saidaY,
      saidaBase,
      todayIdx,
      lastSaldo: points[n - 1]?.saldo ?? 0,
    }
  }, [points, todayKey])

  const labelEvery = grain === "day" ? Math.ceil(points.length / 8) : 1
  const tip = hover != null ? points[hover] : null

  return (
    <section className="bsec">
      <header className="bsec-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>{sectionIndex}</span>
        </div>
        <div>
          <h2>Tendência</h2>
          <p className="bsec-note">Saldo acumulado até hoje. · {label}</p>
        </div>
      </header>

      {points.length === 0 || !geometry ? (
        <p className="empty">Sem dados neste período.</p>
      ) : (
        <div className="trend-wrap">
          <div className="chart-legend">
            <span>
              <i className="swatch teal" /> Entradas
            </span>
            <span>
              <i className="swatch ink" /> Saídas
            </span>
            <span>
              <i className="swatch slate" /> Saldo acumulado
            </span>
          </div>

          <div className="trend-chart" onMouseLeave={() => setHover(null)}>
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

              {points.map((p, i) => {
                const x = geometry.xAt(i)
                const ys = geometry.saidaY(p.saidas)
                return (
                  <g key={p.key}>
                    {p.saidas > 0 ? (
                      <rect
                        className="day-bar out"
                        x={x - geometry.barW / 2}
                        y={ys}
                        width={geometry.barW}
                        height={Math.max(1, geometry.saidaBase - ys)}
                      />
                    ) : null}
                    <rect
                      className="hit"
                      x={x - geometry.innerW / geometry.n / 2}
                      y={PAD.t}
                      width={geometry.innerW / geometry.n}
                      height={H - PAD.t - PAD.b}
                      onMouseEnter={() => setHover(i)}
                    />
                  </g>
                )
              })}

              <path className="saldo-line" d={geometry.line} />

              {points.map((p, i) =>
                p.entradas > 0 ? (
                  <circle
                    key={`in-${p.key}`}
                    className="entrada-mark"
                    cx={geometry.xAt(i)}
                    cy={geometry.yAt(p.saldo)}
                    r={3}
                  />
                ) : null,
              )}

              <text
                className="saldo-end mono"
                x={geometry.xAt(geometry.n - 1) + 8}
                y={geometry.yAt(geometry.lastSaldo) + 4}
              >
                {formatEuro(geometry.lastSaldo)}
              </text>

              {points.map((p, i) =>
                i % labelEvery === 0 || i === points.length - 1 ? (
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
                style={{
                  left: `${((geometry.xAt(hover) / W) * 100).toFixed(1)}%`,
                }}
              >
                <div>{tip.key}</div>
                <div>Entradas {formatEuro(tip.entradas)}</div>
                <div>Saídas {formatEuro(tip.saidas)}</div>
                <div>Saldo {formatEuro(tip.saldo)}</div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}
