import { addMonths, rangeLabel, resolveRange } from "../period"
import type { PeriodMode, PeriodState } from "../types"

const MODES: { id: PeriodMode; label: string }[] = [
  { id: "month", label: "Mês" },
  { id: "quarter", label: "Trimestre" },
  { id: "year", label: "Ano" },
  { id: "custom", label: "Intervalo" },
]

type Props = {
  period: PeriodState
  onChange: (next: PeriodState) => void
}

export function FilterBar({ period, onChange }: Props) {
  const range = resolveRange(period)
  const label = rangeLabel(period, range)

  function setMode(mode: PeriodMode) {
    onChange({ ...period, mode })
  }

  function shift(delta: number) {
    if (period.mode === "custom") return
    if (period.mode === "year") {
      onChange({ ...period, year: period.year + delta })
      return
    }
    if (period.mode === "quarter") {
      const next = addMonths(period.year, period.month, delta * 3)
      onChange({ ...period, year: next.year, month: next.month })
      return
    }
    const next = addMonths(period.year, period.month, delta)
    onChange({ ...period, year: next.year, month: next.month })
  }

  return (
    <div className="filter-stack">
      {period.mode !== "custom" ? (
        <div className="pager mono">
          <button
            type="button"
            className="pager-btn"
            aria-label="Período anterior"
            onClick={() => shift(-1)}
          >
            ‹
          </button>
          <span className="pager-label">{label}</span>
          <button
            type="button"
            className="pager-btn"
            aria-label="Período seguinte"
            onClick={() => shift(1)}
          >
            ›
          </button>
        </div>
      ) : (
        <div className="custom-row">
          <label>
            De
            <input
              type="date"
              value={period.customStart}
              onChange={(e) =>
                onChange({ ...period, customStart: e.target.value })
              }
            />
          </label>
          <label>
            Até
            <input
              type="date"
              value={period.customEnd}
              onChange={(e) =>
                onChange({ ...period, customEnd: e.target.value })
              }
            />
          </label>
        </div>
      )}

      <div className="rail-group">
        <p className="rail-group-kicker mono">Período</p>
        <div className="kind-filter" role="tablist" aria-label="Tipo de período">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={period.mode === m.id}
              className={period.mode === m.id ? "kind active" : "kind"}
              onClick={() => setMode(m.id)}
            >
              <span>{m.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
