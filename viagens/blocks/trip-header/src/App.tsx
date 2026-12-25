import { formatRangePt, formatStayWhen } from "../../../shared/dates.ts"
import { formatEuro, formatEuroOrDash } from "../../../shared/money.ts"
import { todayYmd } from "../../../shared/dates.ts"
import { buildHeader, type HeaderData } from "./model.ts"
import { SCENARIOS, type ScenarioId } from "./sample.ts"

type Props = {
  theme: "light" | "dark"
  data: HeaderData
  today?: string
  preview?: boolean
  scenario?: ScenarioId
  onScenario?: (id: ScenarioId) => void
}

function anyNoSignal(data: HeaderData): boolean {
  return [data.trip, data.stays, data.transports, data.places].some(
    (source) => source.status === "no-signal",
  )
}

function anyHasMore(data: HeaderData): boolean {
  return [data.stays, data.transports, data.places].some((source) => source.hasMore)
}

function loading(data: HeaderData): boolean {
  return [data.trip, data.stays, data.transports, data.places].some(
    (source) => source.status === "loading",
  )
}

export function App({ theme, data, today = todayYmd(), preview, scenario, onScenario }: Props) {
  const trip = data.trip.rows[0]
  const model = trip
    ? buildHeader({
        trip,
        stays: data.stays.rows,
        transports: data.transports.rows,
        places: data.places.rows,
        today,
      })
    : null

  return (
    <div className="app" data-theme={theme}>
      {preview ? (
        <div className="preview-bar">
          {SCENARIOS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={scenario === entry.id}
              onClick={() => onScenario?.(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      ) : null}

      {anyNoSignal(data) ? (
        <div className="banner warn">Alguns dados da viagem não chegaram. A mostrar o último resultado bom, se existir.</div>
      ) : null}
      {anyHasMore(data) ? (
        <div className="banner warn">Há mais linhas do que o bloco consegue ler. Os totais podem estar incompletos.</div>
      ) : null}

      {!model ? (
        <div className="card empty">{loading(data) ? "A carregar a viagem…" : "Não foi possível ler esta página de Destinos."}</div>
      ) : (
        <>
          <div className="hero">
            <div>
              <h1>{model.trip.title || "Viagem"}</h1>
              <div className="muted">{formatRangePt(model.trip.start, model.trip.end)}</div>
            </div>
            <span className={`badge ${model.status.phase}`}>{model.status.label}</span>
          </div>

          <div className="grid">
            <section className="card section">
              <h2>Estadia</h2>
              {data.stays.status === "no-signal" && data.stays.rows.length === 0 ? (
                <div className="empty">Sem sinal das estadias.</div>
              ) : model.stayEmpty ? (
                <div className="empty">Ainda sem estadia ligada a esta viagem.</div>
              ) : model.stay ? (
                <>
                  <div className="stay-name">{model.stay.name || "Estadia"}</div>
                  <div className="muted">{model.stay.address || "Sem morada"}</div>
                  <div className="muted stay-when">{formatStayWhen(model.stay.checkIn, model.stay.checkOut)}</div>
                  <div className="meta">
                    {model.stay.conditions ? <span className="pill">{model.stay.conditions}</span> : null}
                    {model.stay.status ? <span className="pill">{model.stay.status}</span> : null}
                  </div>
                </>
              ) : (
                <div className="empty">Ainda sem estadia ligada a esta viagem.</div>
              )}
            </section>

            <section className="card section">
              <h2>Locais</h2>
              {data.places.status === "no-signal" && data.places.rows.length === 0 ? (
                <div className="empty">Sem sinal dos locais.</div>
              ) : (
                <>
                  <div className="counts">
                    <div>
                      <strong>{model.places.confirmed}</strong>
                      <span className="muted">Confirmados</span>
                    </div>
                    <div>
                      <strong>{model.places.planned}</strong>
                      <span className="muted">Planeados</span>
                    </div>
                    <div>
                      <strong>{model.places.visited}</strong>
                      <span className="muted">Visitados</span>
                    </div>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <span style={{ width: `${Math.round(model.places.progress * 100)}%` }} />
                  </div>
                </>
              )}
            </section>
          </div>

          <section className="card section" style={{ marginTop: 10 }}>
            <h2>Custos</h2>
            {data.stays.status === "no-signal" &&
            data.transports.status === "no-signal" &&
            data.places.status === "no-signal" &&
            data.stays.rows.length + data.transports.rows.length + data.places.rows.length === 0 ? (
              <div className="empty">Sem sinal para calcular os custos.</div>
            ) : (
              <div className="costs">
                <div className="cost">
                  <span>Custo total</span>
                  <strong>{formatEuro(model.costs.total)}</strong>
                </div>
                <div className="cost">
                  <span>Pago</span>
                  <strong>{formatEuro(model.costs.paid)}</strong>
                </div>
                <div className="cost">
                  <span>Por pagar</span>
                  <strong>{formatEuro(model.costs.remaining)}</strong>
                </div>
                <div className="cost">
                  <span>Por pessoa</span>
                  <strong>{formatEuroOrDash(model.costs.perPerson)}</strong>
                </div>
                <div className="cost">
                  <span>Por dia</span>
                  <strong>{formatEuroOrDash(model.costs.perDay)}</strong>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
