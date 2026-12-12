import { useMemo, useState } from "react"
import { formatEuro, formatPercent, sum } from "../format"
import { resolveRange } from "../period"
import { monthCountInRange } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import {
  goalForPeriod,
  goalTone,
  useCategoryGoals,
} from "../useCategoryGoals"

type Props = {
  data: PeriodData
  period: PeriodState
}

export function CategoriasTab({ data, period }: Props) {
  const goals = useCategoryGoals()
  const monthCount = useMemo(
    () => monthCountInRange(resolveRange(period)),
    [period],
  )
  const [open, setOpen] = useState<string | null>(null)
  const [side, setSide] = useState<"saidas" | "entradas">("saidas")

  const saidas = useMemo(() => aggregateByLabel(data.gastos), [data.gastos])
  const entradas = useMemo(
    () => aggregateByLabel(data.entradas),
    [data.entradas],
  )
  const saidasTotal = sum(saidas.map((b) => b.total))
  const entradasTotal = sum(entradas.map((b) => b.total))
  const maxSaida = saidas[0]?.total ?? 0
  const maxEntrada = entradas[0]?.total ?? 0

  const active = side === "saidas" ? saidas : entradas
  const activeTotal = side === "saidas" ? saidasTotal : entradasTotal
  const activeMax = side === "saidas" ? maxSaida : maxEntrada
  const rows = useMemo(() => {
    if (!open) return []
    const source = side === "saidas" ? data.gastos : data.entradas
    return source
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [open, side, data.gastos, data.entradas])

  if (data.status === "loading") {
    return <p className="status-line">A carregar categorias…</p>
  }

  return (
    <div className="categorias-rich">
      <div className="cat-side-toggle" role="tablist" aria-label="Tipo">
        <button
          type="button"
          role="tab"
          aria-selected={side === "saidas"}
          className={side === "saidas" ? "mode active" : "mode"}
          onClick={() => {
            setSide("saidas")
            setOpen(null)
          }}
        >
          Saídas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={side === "entradas"}
          className={side === "entradas" ? "mode active" : "mode"}
          onClick={() => {
            setSide("entradas")
            setOpen(null)
          }}
        >
          Entradas
        </button>
      </div>

      <div className="cat-hero">
        <div>
          <span className="kpi-label">
            {side === "saidas" ? "Total saídas" : "Total entradas"}
          </span>
          <p className={`cat-hero-value ${side === "saidas" ? "out" : "in"}`}>
            {formatEuro(activeTotal)}
          </p>
        </div>
        <div
          className={side === "entradas" ? "cat-donut is-in" : "cat-donut"}
          aria-hidden
        >
          {active.slice(0, 6).map((b, i) => {
            const share = activeTotal > 0 ? b.total / activeTotal : 0
            return (
              <div
                key={b.name}
                className="donut-seg"
                style={{
                  flexGrow: Math.max(share, 0.02),
                  opacity: 1 - i * 0.08,
                }}
                title={`${b.name} ${formatPercent(share)}`}
              />
            )
          })}
        </div>
      </div>

      <ul className="cat-rank-graph">
        {active.length === 0 ? (
          <li className="empty">
            {side === "saidas"
              ? "Sem saídas neste período."
              : "Sem entradas neste período."}
          </li>
        ) : (
          active.map((b) => {
            const width = activeMax > 0 ? (b.total / activeMax) * 100 : 0
            const share = activeTotal > 0 ? b.total / activeTotal : 0
            const monthly =
              side === "saidas"
                ? goals.byName.get(b.name.toLocaleLowerCase("pt-PT"))
                : null
            const goal =
              side === "saidas"
                ? goalForPeriod(monthly ?? null, monthCount)
                : null
            const tone = side === "saidas" ? goalTone(b.total, goal) : "none"
            const goalPct =
              goal && goal > 0 ? Math.min((b.total / goal) * 100, 100) : null
            const isOpen = open === b.name
            return (
              <li key={b.name}>
                <button
                  type="button"
                  className={isOpen ? "cat-rank-row open" : "cat-rank-row"}
                  onClick={() => setOpen(isOpen ? null : b.name)}
                >
                  <div className="cat-rank-top">
                    <span className="bar-name">{b.name}</span>
                    <span className={`bar-vals tone-${tone}`}>
                      {formatEuro(b.total)}
                      <span className="muted"> · {formatPercent(share)}</span>
                    </span>
                  </div>
                  <div className="cat-track">
                    <div
                      className={`cat-fill ${side === "saidas" ? "out" : "in"}`}
                      style={{ width: `${width}%` }}
                    />
                    {goalPct != null ? (
                      <span
                        className="goal-tick"
                        style={{ left: `${goalPct}%` }}
                        title={`Objectivo ${formatEuro(goal!)}`}
                      />
                    ) : null}
                  </div>
                  {goal != null ? (
                    <p className="cat-goal-line muted mono">
                      objectivo {formatEuro(goal)} ·{" "}
                      {formatPercent(b.total / goal)}
                    </p>
                  ) : null}
                </button>
                {isOpen ? (
                  <ul className="cat-mov-list cat-mov-all nested">
                    {rows.map((r) => (
                      <li key={r.id}>
                        <span className="cat-mov-date mono">{r.date}</span>
                        <span className="cat-mov-desc">
                          {r.descricao || r.label}
                        </span>
                        <span
                          className={`cat-mov-val ${side === "saidas" ? "out" : "in"}`}
                        >
                          {formatEuro(r.valor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            )
          })
        )}
      </ul>

      {data.status === "partial" || data.hasMore ? (
        <p className="warn">Totais podem estar incompletos para este intervalo.</p>
      ) : null}
    </div>
  )
}
