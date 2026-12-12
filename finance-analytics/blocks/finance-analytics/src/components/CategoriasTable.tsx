import { Fragment, useMemo, useState } from "react"
import { formatCount, formatEuro, formatPercent, sum } from "../format"
import { goalBarWidths, ledFor } from "../goalBar"
import type { PeriodData } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import { goalForPeriod } from "../useCategoryGoals"

type Props = {
  data: PeriodData
  goalsByName: Map<string, number | null>
  monthCount: number
}

/** Table view of categories (former Categorias tab body). */
export function CategoriasTable({ data, goalsByName, monthCount }: Props) {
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
        led: "none" as const,
      }))
    }
    return saidas
      .map((b) => {
        const monthly = goalsByName.get(b.name.toLocaleLowerCase("pt-PT"))
        const goal = goalForPeriod(monthly ?? null, monthCount)
        const ratio = goal && goal > 0 ? b.total / goal : Number.NaN
        return {
          name: b.name,
          total: b.total,
          count: b.count,
          goal,
          ratio,
          led: ledFor(ratio, goal != null),
        }
      })
      .sort((a, b) => {
        const ar = Number.isFinite(a.ratio) ? a.ratio : -1
        const br = Number.isFinite(b.ratio) ? b.ratio : -1
        return br - ar
      })
  }, [side, saidas, entradas, goalsByName, monthCount])

  const maxRatio = useMemo(
    () =>
      rows.reduce(
        (m, r) => (Number.isFinite(r.ratio) && r.ratio > m ? r.ratio : m),
        1,
      ),
    [rows],
  )

  const detail = useMemo(() => {
    if (!open) return []
    const source = side === "saidas" ? data.gastos : data.entradas
    return source
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [open, side, data.gastos, data.entradas])

  const stackTotal = side === "saidas" ? saidasTotal : entradasTotal

  return (
    <div className="categorias-table">
      <div className="underline-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={side === "saidas"}
          className={side === "saidas" ? "utab active" : "utab"}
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
          role="tab"
          aria-selected={side === "entradas"}
          className={side === "entradas" ? "utab active" : "utab"}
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

      <div className="prose-table-wrap">
        <table className="prose-table">
          <thead>
            <tr>
              <th>Categoria</th>
              <th className="num">Valor</th>
              <th className="num">
                {side === "saidas" ? "% objetivo" : "Quota"}
              </th>
              <th className="num">Mov.</th>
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
                    ? goalBarWidths(b.ratio, maxRatio)
                    : { fill: share * 100, excess: 0 }
                const over = Number.isFinite(b.ratio) && b.ratio > 1
                const isOpen = open === b.name
                return (
                  <Fragment key={b.name}>
                    <tr
                      className={isOpen ? "open" : undefined}
                      onClick={() => setOpen(isOpen ? null : b.name)}
                    >
                      <td>
                        <span className="cat-name">
                          {side === "saidas" ? (
                            <i className={`wp-dot led-${b.led}`} aria-hidden />
                          ) : (
                            <i className="wp-dot led-good" aria-hidden />
                          )}
                          {b.name}
                        </span>
                      </td>
                      <td className="mono num data-text">
                        {formatEuro(b.total)}
                        {over && b.goal != null ? (
                          <span className="bad-text excess-inline">
                            {" "}
                            +{formatEuro(b.total - b.goal)}
                          </span>
                        ) : null}
                      </td>
                      <td className="mono num data-text">
                        {side === "saidas" && b.goal != null
                          ? formatPercent(b.ratio)
                          : formatPercent(share)}
                      </td>
                      <td className="mono num">{formatCount(b.count)}</td>
                      <td className="bar-cell">
                        <div className="goal-track">
                          <div
                            className={
                              side === "entradas"
                                ? "goal-fill good"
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
