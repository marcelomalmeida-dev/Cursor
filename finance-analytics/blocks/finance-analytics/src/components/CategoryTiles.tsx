import { useMemo, useState, type CSSProperties } from "react"
import { formatEuro, formatPercent } from "../format"
import type { MoneyRow } from "../types"
import { aggregateByLabel } from "../usePeriodData"
import {
  goalForPeriod,
  goalTone,
  type GoalTone,
} from "../useCategoryGoals"

type Props = {
  gastos: MoneyRow[]
  goalsByName: Map<string, number | null>
  monthCount: number
}

function toneClass(tone: GoalTone): string {
  if (tone === "ok") return "tone-ok"
  if (tone === "warn") return "tone-warn"
  if (tone === "over") return "tone-over"
  return "tone-none"
}

export function CategoryTiles({ gastos, goalsByName, monthCount }: Props) {
  const buckets = useMemo(() => aggregateByLabel(gastos), [gastos])
  const total = useMemo(
    () => buckets.reduce((acc, b) => acc + b.total, 0),
    [buckets],
  )
  const [open, setOpen] = useState<string | null>(null)

  const detailRows = useMemo(() => {
    if (!open) return []
    return gastos
      .filter((r) => r.label === open)
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.valor - a.valor))
  }, [gastos, open])

  const selected = open ? buckets.find((b) => b.name === open) : null

  if (buckets.length === 0) {
    return <p className="empty">Sem categorias neste período.</p>
  }

  return (
    <section className="cat-section">
      <div className="sec-index">
        <span className="sec-bar" aria-hidden />
        <span>02 · Categorias</span>
      </div>
      <div className="cat-grid">
        {buckets.map((b) => {
          const share = total > 0 ? b.total / total : Number.NaN
          const monthly = goalsByName.get(b.name.toLocaleLowerCase("pt-PT"))
          const goal = goalForPeriod(monthly ?? null, monthCount)
          const tone = goalTone(b.total, goal)
          const ratio = goal && goal > 0 ? Math.min(b.total / goal, 1.25) : 0
          const isOpen = open === b.name
          return (
            <button
              key={b.name}
              type="button"
              className={
                isOpen
                  ? `cat-tile active ${toneClass(tone)}`
                  : `cat-tile ${toneClass(tone)}`
              }
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : b.name)}
            >
              {goal != null ? (
                <span
                  className="goal-ring"
                  style={
                    {
                      "--goal-pct": `${Math.min(ratio, 1) * 100}%`,
                    } as CSSProperties
                  }
                  title={`Objectivo ${formatEuro(goal)}`}
                  aria-hidden
                />
              ) : (
                <span className="goal-ring empty" aria-hidden />
              )}
              <span className="cat-body">
                <span className="cat-name">{b.name}</span>
                <span className={`cat-value ${toneClass(tone)}`}>
                  {formatEuro(b.total)}
                </span>
                <span className="cat-meta">
                  {formatPercent(share)} · {b.count} mov.
                  {goal != null ? (
                    <>
                      {" "}
                      · obj. {formatEuro(goal)}
                    </>
                  ) : null}
                </span>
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
              <span
                className={`kpi-value ${toneClass(
                  goalTone(
                    selected.total,
                    goalForPeriod(
                      goalsByName.get(
                        selected.name.toLocaleLowerCase("pt-PT"),
                      ) ?? null,
                      monthCount,
                    ),
                  ),
                )}`}
              >
                {formatEuro(selected.total)}
              </span>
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
          <ul className="cat-mov-list cat-mov-all">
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
