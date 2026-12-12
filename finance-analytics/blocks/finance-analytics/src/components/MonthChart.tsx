import { formatEuro } from "../format"
import type { HorizonMonths, MonthBucket } from "../types"

type Props = {
  months: MonthBucket[]
  horizon: HorizonMonths
  onHorizon: (h: HorizonMonths) => void
  status: string
}

const HORIZONS: HorizonMonths[] = [3, 6, 12]

export function MonthChart({ months, horizon, onHorizon, status }: Props) {
  const maxBar = Math.max(
    1,
    ...months.flatMap((m) => [m.entradas, m.saidas, Math.abs(m.saldo)]),
  )

  return (
    <section className="horizon-section">
      <div className="horizon-head">
        <div className="sec-index">
          <span className="sec-bar" aria-hidden />
          <span>03 · Tendência</span>
        </div>
        <div className="horizon-toggle" role="tablist" aria-label="Horizonte">
          {HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              role="tab"
              aria-selected={horizon === h}
              className={horizon === h ? "mode active" : "mode"}
              onClick={() => onHorizon(h)}
            >
              {h} meses
            </button>
          ))}
        </div>
      </div>

      {status === "loading" ? (
        <p className="status-line">A carregar tendência…</p>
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
          <div className="chart-frame">
            {months.map((m) => (
              <div key={m.key} className="chart-col">
                <div className="chart-bars" aria-hidden>
                  <div
                    className="bar in"
                    style={{ height: `${(m.entradas / maxBar) * 100}%` }}
                    title={`Entradas ${formatEuro(m.entradas)}`}
                  />
                  <div
                    className="bar out"
                    style={{ height: `${(m.saidas / maxBar) * 100}%` }}
                    title={`Saídas ${formatEuro(m.saidas)}`}
                  />
                  <div
                    className={`bar net ${m.saldo >= 0 ? "pos" : "neg"}`}
                    style={{
                      height: `${(Math.abs(m.saldo) / maxBar) * 100}%`,
                    }}
                    title={`Saldo ${formatEuro(m.saldo)}`}
                  />
                </div>
                <span className="chart-xlabel mono">{m.label}</span>
              </div>
            ))}
          </div>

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
        </>
      )}
    </section>
  )
}
