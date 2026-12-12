import { useMemo } from "react"
import { formatEuro } from "../format"
import { resolveRange } from "../period"
import { buildTrendSeries } from "../trend"
import type { MoneyRow, PeriodState } from "../types"

type Props = {
  period: PeriodState
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  loading?: boolean
}

const W = 640
const H = 180
const PAD = { t: 16, r: 12, b: 28, l: 12 }

function pathFor(
  values: number[],
  minY: number,
  maxY: number,
  n: number,
): string {
  if (n === 0) return ""
  const innerW = W - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const span = Math.max(1e-6, maxY - minY)
  return values
    .map((v, i) => {
      const x = PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)
      const y = PAD.t + innerH - ((v - minY) / span) * innerH
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(" ")
}

export function TrendChart({ period, gastos, entradas, loading }: Props) {
  const { points, grain, months } = useMemo(
    () => buildTrendSeries(period, gastos, entradas),
    [period, gastos, entradas],
  )
  const range = resolveRange(period)

  const series = useMemo(() => {
    const entradasY = points.map((p) => p.entradas)
    const saidasY = points.map((p) => p.saidas)
    const saldoY = points.map((p) => p.saldo)
    const all = [...entradasY, ...saidasY, ...saldoY]
    const minY = Math.min(0, ...all)
    const maxY = Math.max(1, ...all)
    return {
      entradas: pathFor(entradasY, minY, maxY, points.length),
      saidas: pathFor(saidasY, minY, maxY, points.length),
      saldo: pathFor(saldoY, minY, maxY, points.length),
      minY,
      maxY,
    }
  }, [points])

  const labelEvery = grain === "day" ? Math.ceil(points.length / 8) : 1

  return (
    <section className="horizon-section">
      <div className="horizon-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>03 · Tendência</span>
        </div>
        <p className="trend-caption muted mono">
          {grain === "day" ? "por dia" : "por mês"} · {range.start} →{" "}
          {range.endExclusive}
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
              <line
                className="chart-axis"
                x1={PAD.l}
                x2={W - PAD.r}
                y1={H - PAD.b}
                y2={H - PAD.b}
              />
              {/* zero line if negatives */}
              {series.minY < 0 ? (
                <line
                  className="chart-zero"
                  x1={PAD.l}
                  x2={W - PAD.r}
                  y1={
                    PAD.t +
                    (H - PAD.t - PAD.b) *
                      (1 - (0 - series.minY) / (series.maxY - series.minY))
                  }
                  y2={
                    PAD.t +
                    (H - PAD.t - PAD.b) *
                      (1 - (0 - series.minY) / (series.maxY - series.minY))
                  }
                />
              ) : null}
              <path className="line in" d={series.entradas} fill="none" />
              <path className="line out" d={series.saidas} fill="none" />
              <path className="line net" d={series.saldo} fill="none" />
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
                    y={H - 8}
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
                  <header>
                    <span className="mono">{m.label}</span>
                  </header>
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
                  <p className="month-counts muted">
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
