import { useMemo } from "react"
import { formatEuro } from "../format"
import { rangeLabel, resolveRange } from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  loading?: boolean
}

const W = 720
const H = 220
const PAD = { t: 18, r: 20, b: 32, l: 20 }

function coords(
  values: number[],
  minY: number,
  maxY: number,
  n: number,
): Array<{ x: number; y: number }> {
  const innerW = W - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const span = Math.max(1e-6, maxY - minY)
  return values.map((v, i) => ({
    x: PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW),
    y: PAD.t + innerH - ((v - minY) / span) * innerH,
  }))
}

function linePath(pts: Array<{ x: number; y: number }>): string {
  if (!pts.length) return ""
  return pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ")
}

function areaPath(
  pts: Array<{ x: number; y: number }>,
  baselineY: number,
): string {
  if (!pts.length) return ""
  const line = linePath(pts)
  const last = pts[pts.length - 1]
  const first = pts[0]
  return `${line} L${last.x.toFixed(1)} ${baselineY.toFixed(1)} L${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`
}

export function TrendChart({ period, gastos, entradas, loading }: Props) {
  const { points, grain, months } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)
  const label = rangeLabel(period, range)

  const series = useMemo(() => {
    const entradasY = points.map((p) => p.entradas)
    const saidasY = points.map((p) => p.saidas)
    const saldoY = points.map((p) => p.saldo)
    const all = [...entradasY, ...saidasY, ...saldoY]
    const minY = Math.min(0, ...all)
    const maxY = Math.max(1, ...all) * 1.08
    const n = points.length
    const entrPts = coords(entradasY, minY, maxY, n)
    const saidPts = coords(saidasY, minY, maxY, n)
    const saldPts = coords(saldoY, minY, maxY, n)
    const baseY =
      PAD.t +
      (H - PAD.t - PAD.b) *
        (1 - (0 - minY) / Math.max(1e-6, maxY - minY))
    return {
      entrPts,
      saidPts,
      saldPts,
      entradas: linePath(entrPts),
      saidas: linePath(saidPts),
      saldo: linePath(saldPts),
      areaIn: areaPath(entrPts, baseY),
      areaOut: areaPath(saidPts, baseY),
      minY,
      maxY,
      baseY,
    }
  }, [points])

  const labelEvery = grain === "day" ? Math.ceil(points.length / 7) : 1
  const gridYs = [0.25, 0.5, 0.75].map(
    (t) => PAD.t + (H - PAD.t - PAD.b) * t,
  )

  return (
    <section className="horizon-section">
      <div className="horizon-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>03 · Tendência</span>
        </div>
        <p className="trend-caption">
          {grain === "day" ? "Por dia" : "Por mês"} · {label}
        </p>
      </div>

      {loading ? (
        <p className="status-line">A carregar tendência…</p>
      ) : points.length === 0 ? (
        <p className="empty">Sem dados neste período.</p>
      ) : (
        <>
          <div className="chart-legend">
            <span>
              <i className="swatch in" /> Entradas
            </span>
            <span>
              <i className="swatch out" /> Saídas
            </span>
            <span>
              <i className="swatch net" /> Saldo
            </span>
          </div>

          <div className="line-chart-wrap">
            <svg
              className="line-chart"
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Tendência de entradas, saídas e saldo"
            >
              {gridYs.map((y) => (
                <line
                  key={y}
                  className="chart-grid"
                  x1={PAD.l}
                  x2={W - PAD.r}
                  y1={y}
                  y2={y}
                />
              ))}
              <line
                className="chart-axis"
                x1={PAD.l}
                x2={W - PAD.r}
                y1={H - PAD.b}
                y2={H - PAD.b}
              />
              {series.minY < 0 ? (
                <line
                  className="chart-zero"
                  x1={PAD.l}
                  x2={W - PAD.r}
                  y1={series.baseY}
                  y2={series.baseY}
                />
              ) : null}

              <path className="area in" d={series.areaIn} />
              <path className="area out" d={series.areaOut} />
              <path className="line in" d={series.entradas} />
              <path className="line out" d={series.saidas} />
              <path className="line net" d={series.saldo} />

              {series.entrPts.map((p, i) => (
                <circle
                  key={`e-${points[i].key}`}
                  className="dot in"
                  cx={p.x}
                  cy={p.y}
                  r={grain === "month" ? 3.2 : 2.2}
                />
              ))}
              {series.saidPts.map((p, i) => (
                <circle
                  key={`s-${points[i].key}`}
                  className="dot out"
                  cx={p.x}
                  cy={p.y}
                  r={grain === "month" ? 3.2 : 2.2}
                />
              ))}
              {series.saldPts.map((p, i) => (
                <circle
                  key={`n-${points[i].key}`}
                  className="dot net"
                  cx={p.x}
                  cy={p.y}
                  r={grain === "month" ? 2.8 : 2}
                />
              ))}

              {points.map((p, i) =>
                i % labelEvery === 0 || i === points.length - 1 ? (
                  <text
                    key={p.key}
                    className="chart-tick"
                    x={
                      PAD.l +
                      (points.length === 1
                        ? (W - PAD.l - PAD.r) / 2
                        : (i / (points.length - 1)) * (W - PAD.l - PAD.r))
                    }
                    y={H - 10}
                    textAnchor="middle"
                  >
                    {p.label}
                  </text>
                ) : null,
              )}
            </svg>
          </div>

          {months.length > 1 ? (
            <div className="month-summary">
              {months.map((m) => (
                <article key={m.key} className="month-card">
                  <header>{m.label}</header>
                  <dl>
                    <div>
                      <dt>Entradas</dt>
                      <dd className="in">{formatEuro(m.entradas)}</dd>
                    </div>
                    <div>
                      <dt>Saídas</dt>
                      <dd className="out">{formatEuro(m.saidas)}</dd>
                    </div>
                    <div>
                      <dt>Saldo</dt>
                      <dd className={m.saldo >= 0 ? "in" : "out"}>
                        {formatEuro(m.saldo)}
                      </dd>
                    </div>
                  </dl>
                  <p className="month-counts">
                    {m.entradaCount} ent. · {m.saidaCount} saí.
                  </p>
                </article>
              ))}
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
