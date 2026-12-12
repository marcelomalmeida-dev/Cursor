import { useMemo, useState } from "react"
import { formatEuro, formatPercent } from "../format"
import type { MoneyRow } from "../types"
import { aggregateByLabel } from "../usePeriodData"

type Props = {
  gastos: MoneyRow[]
}

const TOP_N = 8

export function CategoryTiles({ gastos }: Props) {
  const buckets = useMemo(() => aggregateByLabel(gastos), [gastos])
  const total = useMemo(
    () => buckets.reduce((acc, b) => acc + b.total, 0),
    [buckets],
  )
  const [open, setOpen] = useState<string | null>(null)

  const top = buckets.slice(0, TOP_N)
  const selected = open ? buckets.find((b) => b.name === open) : null
  const detailRows = useMemo(() => {
    if (!open) return []
    return gastos
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 12)
  }, [gastos, open])

  if (top.length === 0) {
    return <p className="empty">Sem categorias neste período.</p>
  }

  return (
    <section className="cat-section">
      <div className="sec-index">
        <span className="sec-bar" aria-hidden />
        <span>02 · Categorias</span>
      </div>
      <div className="cat-grid">
        {top.map((b) => {
          const share = total > 0 ? b.total / total : Number.NaN
          const isOpen = open === b.name
          return (
            <button
              key={b.name}
              type="button"
              className={isOpen ? "cat-tile active" : "cat-tile"}
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : b.name)}
            >
              <span className="cat-name">{b.name}</span>
              <span className="cat-value out">{formatEuro(b.total)}</span>
              <span className="cat-meta">
                {formatPercent(share)} · {b.count} mov.
              </span>
            </button>
          )
        })}
      </div>

      {selected ? (
        <div className="cat-detail" role="region" aria-label={selected.name}>
          <div className="cat-detail-head">
            <h3>{selected.name}</h3>
            <button
              type="button"
              className="nav-btn"
              onClick={() => setOpen(null)}
            >
              Fechar
            </button>
          </div>
          <div className="cat-detail-kpis">
            <div>
              <span className="kpi-label">Total</span>
              <span className="kpi-value out">{formatEuro(selected.total)}</span>
            </div>
            <div>
              <span className="kpi-label">Quota</span>
              <span className="kpi-value">
                {formatPercent(total > 0 ? selected.total / total : Number.NaN)}
              </span>
            </div>
            <div>
              <span className="kpi-label">Movimentos</span>
              <span className="kpi-value">{selected.count}</span>
            </div>
          </div>
          <ul className="cat-mov-list">
            {detailRows.map((r) => (
              <li key={r.id}>
                <span className="cat-mov-date mono">{r.date}</span>
                <span className="cat-mov-desc">
                  {r.descricao || r.label}
                </span>
                <span className="cat-mov-val out">{formatEuro(r.valor)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
