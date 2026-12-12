import { Fragment, useMemo, useState } from "react"
import { formatCount, formatEuro, formatPercent, sum } from "../format"
import { resolveRange } from "../period"
import { monthCountInRange } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { goalForPeriod, useCategoryGoals } from "../useCategoryGoals"

type Props = {
  data: PeriodData
  period: PeriodState
}

function barWidths(ratio: number): { fill: number; excess: number } {
  if (!Number.isFinite(ratio) || ratio <= 0) return { fill: 0, excess: 0 }
  return {
    fill: Math.min(ratio, 1) * 80,
    excess: ratio > 1 ? Math.min(ratio - 1, 1) * 20 : 0,
  }
}

export function CategoriasTab({ data, period }: Props) {
  const goals = useCategoryGoals()
  const monthCount = useMemo(
    () => monthCountInRange(resolveRange(period)),
    [period],
  )
  const [side, setSide] = useState<"saidas" | "entradas">("saidas")
  const [open, setOpen] = useState<string | null>(null)

  const saidas = useMemo(() => aggregateByLabel(data.gastos), [data.gastos])
  const entradas = useMemo(
    () => aggregateByLabel(data.entradas),
    [data.entradas],
  )
  const saidasTotal = sum(saidas.map((b) => b.total))
  const entradasTotal = sum(entradas.map((b) => b.total))

  const rows = useMemo(() => {
    if (side === "entradas") {
      return entradas.map((b) => ({
        name: b.name,
        total: b.total,
        count: b.count,
        goal: null as number | null,
        ratio: Number.NaN,
      }))
    }
    return saidas
      .map((b) => {
        const monthly = goals.byName.get(b.name.toLocaleLowerCase("pt-PT"))
        const goal = goalForPeriod(monthly ?? null, monthCount)
        const ratio = goal && goal > 0 ? b.total / goal : Number.NaN
        return { name: b.name, total: b.total, count: b.count, goal, ratio }
      })
      .sort((a, b) => {
        const ar = Number.isFinite(a.ratio) ? a.ratio : -1
        const br = Number.isFinite(b.ratio) ? b.ratio : -1
        return br - ar
      })
  }, [side, saidas, entradas, goals.byName, monthCount])

  const detail = useMemo(() => {
    if (!open) return []
    const source = side === "saidas" ? data.gastos : data.entradas
    return source
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [open, side, data.gastos, data.entradas])

  const stackTotal = side === "saidas" ? saidasTotal : entradasTotal

  if (data.status === "loading") {
    return <p className="status-line">A carregar categorias…</p>
  }

  return (
    <div className="categorias-rich">
      <div className="kind-filter horizontal" role="tablist">
        <button
          type="button"
          className={side === "saidas" ? "kind active" : "kind"}
          onClick={() => {
            setSide("saidas")
            setOpen(null)
          }}
        >
          <span>Saídas</span>
          <span className="kind-count mono">
            {formatCount(data.gastos.length)}
          </span>
        </button>
        <button
          type="button"
          className={side === "entradas" ? "kind active" : "kind"}
          onClick={() => {
            setSide("entradas")
            setOpen(null)
          }}
        >
          <span>Entradas</span>
          <span className="kind-count mono">
            {formatCount(data.entradas.length)}
          </span>
        </button>
      </div>

      <div className="cat-hero">
        <div>
          <span className="kpi-label">
            Total {side === "saidas" ? "saídas" : "entradas"}
          </span>
          <p
            className={
              side === "entradas" ? "cat-hero-value teal" : "cat-hero-value"
            }
          >
            {formatEuro(stackTotal)}
          </p>
        </div>
        <div className="cat-stack" aria-hidden>
          {rows.slice(0, 8).map((b) => {
            const share = stackTotal > 0 ? b.total / stackTotal : 0
            const over =
              side === "saidas" && Number.isFinite(b.ratio) && b.ratio > 1
            return (
              <div
                key={b.name}
                className={
                  over
                    ? "stack-seg over"
                    : side === "entradas"
                      ? "stack-seg in"
                      : "stack-seg"
                }
                style={{ flexGrow: Math.max(share, 0.02) }}
                title={b.name}
              />
            )
          })}
        </div>
      </div>

      <div className="prose-table-wrap">
        <table className="prose-table">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Valor</th>
              <th>{side === "saidas" ? "% objetivo" : "Quota"}</th>
              <th>Mov.</th>
              <th aria-label="Barra" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  Sem dados neste período.
                </td>
              </tr>
            ) : (
              rows.map((b) => {
                const share = stackTotal > 0 ? b.total / stackTotal : 0
                const { fill, excess } =
                  side === "saidas" && b.goal != null
                    ? barWidths(b.ratio)
                    : { fill: share * 100, excess: 0 }
                const over = Number.isFinite(b.ratio) && b.ratio > 1
                const isOpen = open === b.name
                return (
                  <Fragment key={b.name}>
                    <tr
                      className={isOpen ? "open" : undefined}
                      onClick={() => setOpen(isOpen ? null : b.name)}
                    >
                      <td>{b.name}</td>
                      <td className={`mono ${over ? "signal-text" : ""}`}>
                        {formatEuro(b.total)}
                      </td>
                      <td className={`mono ${over ? "signal-text" : ""}`}>
                        {side === "saidas" && b.goal != null
                          ? formatPercent(b.ratio)
                          : formatPercent(share)}
                      </td>
                      <td className="mono">{formatCount(b.count)}</td>
                      <td className="bar-cell">
                        <div className="goal-track">
                          <div
                            className={
                              side === "entradas"
                                ? "goal-fill teal"
                                : "goal-fill"
                            }
                            style={{ width: `${fill}%` }}
                          />
                          {excess > 0 ? (
                            <div
                              className="goal-excess"
                              style={{ left: "80%", width: `${excess}%` }}
                            />
                          ) : null}
                          {side === "saidas" && b.goal != null ? (
                            <span className="goal-marker" />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="detail-row">
                        <td colSpan={5}>
                          <ul className="cat-mov-list cat-mov-all">
                            {detail.map((m) => (
                              <li key={m.id}>
                                <span className="cat-mov-date mono">
                                  {m.date}
                                </span>
                                <span className="cat-mov-desc">
                                  {m.descricao || m.label}
                                </span>
                                <span className="cat-mov-val mono">
                                  {formatEuro(m.valor)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
