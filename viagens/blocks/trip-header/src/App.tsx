import { formatRangePt, formatStayWhen } from "../../../shared/dates.ts"
import { formatEuro, formatEuroOrDash } from "../../../shared/money.ts"
import { todayYmd } from "../../../shared/dates.ts"
import { Symbol } from "../../../shared/Symbol.tsx"
import { buildHeader, type HeaderData } from "./model.ts"
import { SCENARIOS, type ScenarioId } from "./sample.ts"

type Props = {
  theme: "light" | "dark"
  contrast?: string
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

function stayLive(status: string | null): boolean {
  if (!status) return false
  const value = status.toLocaleLowerCase("pt")
  return value.includes("reserv") || value.includes("confirm")
}

export function App({
  theme,
  contrast,
  data,
  today = todayYmd(),
  preview,
  scenario,
  onScenario,
}: Props) {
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
    <div className="app" data-theme={theme} data-contrast={contrast === "high" ? "high" : undefined}>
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

      <div className="mast">
        <Symbol />
        <p className="tool">Viagem</p>
      </div>

      {anyNoSignal(data) ? (
        <p className="banner">Alguns dados da viagem não chegaram. A mostrar o último resultado bom, se existir.</p>
      ) : null}
      {anyHasMore(data) ? (
        <p className="banner">Há mais linhas do que o bloco consegue ler. Os totais podem estar incompletos.</p>
      ) : null}

      {!model ? (
        <p className="empty">{loading(data) ? "A carregar a viagem…" : "Não foi possível ler esta página de Destinos."}</p>
      ) : (
        <>
          <p className="kicker">{formatRangePt(model.trip.start, model.trip.end)}</p>
          <h1>{model.trip.title || "Viagem"}</h1>

          <p className={`now ${model.status.phase}`}>
            {model.status.phase === "future" && model.status.daysUntil != null ? (
              <>
                <strong>{model.status.daysUntil}</strong>
                <span className="now-label">
                  {model.status.daysUntil === 1 ? "dia até à partida" : "dias até à partida"}
                </span>
              </>
            ) : model.status.phase === "ongoing" && model.status.dayIndex != null ? (
              <>
                <strong>
                  {model.status.dayIndex}
                  {model.status.dayCount ? ` / ${model.status.dayCount}` : ""}
                </strong>
                <span className="now-label">dia da viagem</span>
              </>
            ) : (
              <>
                <strong>{model.status.label}</strong>
              </>
            )}
          </p>
          {model.status.phase === "ongoing" && model.status.dayIndex && model.status.dayCount ? (
            <div className="trip-meter" aria-hidden="true">
              <span style={{ width: `${Math.round((model.status.dayIndex / model.status.dayCount) * 100)}%` }} />
            </div>
          ) : null}

          <div className="split">
            <section className="panel">
              <h2>Estadia</h2>
              {data.stays.status === "no-signal" && data.stays.rows.length === 0 ? (
                <p className="empty">Sem sinal das estadias.</p>
              ) : model.stayEmpty || !model.stay ? (
                <p className="empty">Ainda sem estadia ligada a esta viagem.</p>
              ) : (
                <>
                  <p className="stay-name">{model.stay.name || "Estadia"}</p>
                  <p className="stay-line">{model.stay.address || "Sem morada"}</p>
                  <p className="stay-line">{formatStayWhen(model.stay.checkIn, model.stay.checkOut)}</p>
                  {model.stay.status || model.stay.conditions ? (
                    <p className="state">
                      <span className={`led${stayLive(model.stay.status) ? " on" : ""}`} aria-hidden="true" />
                      {[model.stay.status, model.stay.conditions].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </>
              )}
            </section>

            <section className="panel">
              <h2>Locais</h2>
              {data.places.status === "no-signal" && data.places.rows.length === 0 ? (
                <p className="empty">Sem sinal dos locais.</p>
              ) : (
                <>
                  <div className="counts">
                    <div>
                      <strong>{model.places.confirmed}</strong>
                      <span>Confirmados</span>
                    </div>
                    <div>
                      <strong>{model.places.planned}</strong>
                      <span>Planeados</span>
                    </div>
                    <div>
                      <strong>{model.places.visited}</strong>
                      <span>Visitados</span>
                    </div>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <span style={{ width: `${Math.round(model.places.progress * 100)}%` }} />
                  </div>
                </>
              )}
            </section>
          </div>

          <section className="costs">
            <h2>Custos</h2>
            {data.stays.status === "no-signal" &&
            data.transports.status === "no-signal" &&
            data.places.status === "no-signal" &&
            data.stays.rows.length + data.transports.rows.length + data.places.rows.length === 0 ? (
              <p className="empty">Sem sinal para calcular os custos.</p>
            ) : (
              <div className="cost-row">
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
