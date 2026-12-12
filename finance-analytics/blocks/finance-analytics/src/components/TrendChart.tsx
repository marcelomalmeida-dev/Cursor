import { useMemo, useState } from "react"
import { formatEuro } from "../format"
import { rangeLabel, resolveRange } from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
}

const W = 720
const H = 240
const PAD = { t: 16, r: 16, b: 36, l: 52 }

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = Math.max(1, max - min)
  const raw = span / (count - 1)
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = Math.ceil(raw / pow) * pow
  const start = Math.floor(min / step) * step
  const ticks: number[] = []
  for (let v = start; v <= max + step * 0.01; v += step) ticks.push(v)
  return ticks.slice(0, 5)
}

export function TrendChart({ period, gastos, entradas }: Props) {
  const { points, grain } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)
  const label = rangeLabel(period, range)
  const [hover, setHover] = useState<number | null>(null)

  const geometry = useMemo(() => {
    const n = points.length
    if (!n) return null
    const flows = points.flatMap((p) => [p.entradas, p.saidas])
    const maxFlow = Math.max(1, ...flows)
    const saldos = points.map((p) => p.saldo)
    const minS = Math.min(0, ...saldos)
    const maxS = Math.max(1, ...saldos)
    const minY = Math.min(minS, 0)
    const maxY = Math.max(maxS, maxFlow) * 1.05
    const ticks = niceTicks(minY, maxY, 4)
    const innerW = W - PAD.l - PAD.r
    const innerH = H - PAD.t - PAD.b
    const yAt = (v: number) =>
      PAD.t + innerH - ((v - minY) / Math.max(1e-6, maxY - minY)) * innerH
    const xAt = (i: number) =>
      PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)
    const barW = Math.max(2, Math.min(10, (innerW / n) * 0.28))
    const line = points
      .map((p, i) => {
        const x = xAt(i)
        const y = yAt(p.saldo)
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(" ")
    return { maxY, minY, ticks, yAt, xAt, barW, line, n, innerW }
  }, [points])

  const labelEvery = grain === "day" ? Math.ceil(points.length / 8) : 1
  const tip = hover != null ? points[hover] : null

  return (
    <section className="bsec">
      <header className="bsec-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>02</span>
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

          <div
            className="trend-chart"
            onMouseLeave={() => setHover(null)}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Tendência"
            >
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
                    {Math.round(t).toLocaleString("pt-PT")}
                  </text>
                </g>
              ))}

              {points.map((p, i) => {
                const x = geometry.xAt(i)
                const ye = geometry.yAt(p.entradas)
                const ys = geometry.yAt(p.saidas)
                const base = geometry.yAt(0)
                return (
                  <g key={p.key}>
                    <rect
                      className="day-bar in"
                      x={x - geometry.barW - 1}
                      y={Math.min(ye, base)}
                      width={geometry.barW}
                      height={Math.max(1, Math.abs(base - ye))}
                    />
                    <rect
                      className="day-bar out"
                      x={x + 1}
                      y={Math.min(ys, base)}
                      width={geometry.barW}
                      height={Math.max(1, Math.abs(base - ys))}
                    />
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
              {points.map((p, i) => (
                <circle
                  key={`d-${p.key}`}
                  className="saldo-dot"
                  cx={geometry.xAt(i)}
                  cy={geometry.yAt(p.saldo)}
                  r={hover === i ? 3.5 : 2.5}
                />
              ))}

              {points.map((p, i) =>
                i % labelEvery === 0 || i === points.length - 1 ? (
                  <text
                    key={`t-${p.key}`}
                    className="chart-tick"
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
