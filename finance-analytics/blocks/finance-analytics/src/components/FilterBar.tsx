import {
  addMonths,
  quarterOf,
  rangeLabel,
  resolveRange,
  ymd,
  daysInMonth,
} from "../period"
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
    <div className="filter-bar">
      <div className="mode-row" role="tablist" aria-label="Tipo de período">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={period.mode === m.id}
            className={period.mode === m.id ? "mode active" : "mode"}
            onClick={() => setMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      {period.mode !== "custom" ? (
        <div className="nav-row">
          <button type="button" className="nav-btn" onClick={() => shift(-1)}>
            Anterior
          </button>
          <span className="range-label">{label}</span>
          <button type="button" className="nav-btn" onClick={() => shift(1)}>
            Seguinte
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
          <span className="range-label muted">{label}</span>
        </div>
      )}

      {period.mode === "quarter" ? (
        <p className="hint">
          T{quarterOf(period.month)} · âncora {ymd(period.year, period.month, 1).slice(0, 7)}
        </p>
      ) : null}

      {period.mode === "month" ? (
        <p className="hint">
          {daysInMonth(period.year, period.month)} dias no mês
        </p>
      ) : null}
    </div>
  )
}
