import { useEffect, useId, useRef, useState } from "react"
import {
  addMonths,
  daysInMonth,
  MONTHS_PT,
  quarterOf,
  todayParts,
  ymd,
} from "../period"
import type { PeriodState } from "../types"

type Props = {
  period: PeriodState
  label: string
  onChange: (next: PeriodState) => void
}

export function PeriodPicker({ period, label, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [browseYear, setBrowseYear] = useState(period.year)
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const today = todayParts()

  useEffect(() => {
    if (open) setBrowseYear(period.year)
  }, [open, period.year])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", onDoc)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDoc)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  function pickMonth(month: number, year = browseYear) {
    if (year > today.year || (year === today.year && month > today.month)) return
    onChange({
      ...period,
      mode: "month",
      month,
      year,
      customStart: ymd(year, month, 1),
      customEnd: ymd(year, month, daysInMonth(year, month)),
    })
    setOpen(false)
    btnRef.current?.focus()
  }

  function pickQuarter(q: number) {
    const month = q * 3
    if (
      browseYear > today.year ||
      (browseYear === today.year && (q - 1) * 3 + 1 > today.month)
    ) {
      return
    }
    onChange({
      ...period,
      mode: "quarter",
      month,
      year: browseYear,
    })
    setOpen(false)
    btnRef.current?.focus()
  }

  function pickYear(year: number) {
    if (year > today.year) return
    onChange({ ...period, mode: "year", year, month: 12 })
    setOpen(false)
    btnRef.current?.focus()
  }

  function setCustomMonth(which: "start" | "end", month: number) {
    const year = browseYear
    const startDay = ymd(year, month, 1)
    const endDay = ymd(year, month, daysInMonth(year, month))
    if (which === "start") {
      onChange({
        ...period,
        mode: "custom",
        customStart: startDay,
        customEnd:
          period.customEnd >= startDay ? period.customEnd : endDay,
        month,
        year,
      })
    } else {
      onChange({
        ...period,
        mode: "custom",
        customEnd: endDay,
        customStart:
          period.customStart <= endDay ? period.customStart : startDay,
        month,
        year,
      })
    }
  }

  const years = Array.from(
    { length: Math.max(1, today.year - 2022) },
    (_, i) => today.year - i,
  )

  return (
    <div className="period-picker" ref={rootRef}>
      <button
        ref={btnRef}
        type="button"
        className="pager-label-btn mono"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{label}</span>
        <span className="pager-caret" aria-hidden>
          ▾
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          className="period-popover"
          role="dialog"
          aria-label="Escolher período"
        >
          <div className="period-pop-head mono">
            <button
              type="button"
              className="pager-btn"
              aria-label="Ano anterior"
              onClick={() => setBrowseYear((y) => y - 1)}
            >
              ‹
            </button>
            <span>{browseYear}</span>
            <button
              type="button"
              className="pager-btn"
              aria-label="Ano seguinte"
              disabled={browseYear >= today.year}
              onClick={() =>
                setBrowseYear((y) => Math.min(today.year, y + 1))
              }
            >
              ›
            </button>
          </div>

          {period.mode === "month" ? (
            <div className="period-month-grid">
              {MONTHS_PT.map((name, i) => {
                const month = i + 1
                const future =
                  browseYear > today.year ||
                  (browseYear === today.year && month > today.month)
                const selected =
                  period.mode === "month" &&
                  period.year === browseYear &&
                  period.month === month
                const isCurrent =
                  browseYear === today.year && month === today.month
                return (
                  <button
                    key={name}
                    type="button"
                    className={
                      selected
                        ? "period-cell selected mono"
                        : "period-cell mono"
                    }
                    disabled={future}
                    onClick={() => pickMonth(month)}
                  >
                    {name}
                    {isCurrent ? (
                      <i className="period-now-dot" aria-hidden />
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}

          {period.mode === "quarter" ? (
            <div className="period-quarter-grid">
              {[1, 2, 3, 4].map((q) => {
                const startMonth = (q - 1) * 3 + 1
                const future =
                  browseYear > today.year ||
                  (browseYear === today.year && startMonth > today.month)
                const selected =
                  period.year === browseYear &&
                  quarterOf(period.month) === q
                return (
                  <button
                    key={q}
                    type="button"
                    className={
                      selected
                        ? "period-cell selected mono"
                        : "period-cell mono"
                    }
                    disabled={future}
                    onClick={() => pickQuarter(q)}
                  >
                    T{q}
                  </button>
                )
              })}
            </div>
          ) : null}

          {period.mode === "year" ? (
            <div className="period-year-list">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={
                    period.year === y
                      ? "period-cell selected mono"
                      : "period-cell mono"
                  }
                  disabled={y > today.year}
                  onClick={() => pickYear(y)}
                >
                  {y}
                </button>
              ))}
            </div>
          ) : null}

          {period.mode === "custom" ? (
            <div className="period-custom-pick">
              <p className="rail-group-kicker mono">De</p>
              <div className="period-month-grid">
                {MONTHS_PT.map((name, i) => (
                  <button
                    key={`s-${name}`}
                    type="button"
                    className="period-cell mono"
                    onClick={() => setCustomMonth("start", i + 1)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <p className="rail-group-kicker mono">Até</p>
              <div className="period-month-grid">
                {MONTHS_PT.map((name, i) => (
                  <button
                    key={`e-${name}`}
                    type="button"
                    className="period-cell mono"
                    onClick={() => setCustomMonth("end", i + 1)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function shiftPeriod(period: PeriodState, delta: number): PeriodState {
  if (period.mode === "custom") return period
  if (period.mode === "year") {
    return { ...period, year: period.year + delta }
  }
  if (period.mode === "quarter") {
    const next = addMonths(period.year, period.month, delta * 3)
    return { ...period, year: next.year, month: next.month }
  }
  const next = addMonths(period.year, period.month, delta)
  return {
    ...period,
    year: next.year,
    month: next.month,
    customStart: ymd(next.year, next.month, 1),
    customEnd: ymd(
      next.year,
      next.month,
      daysInMonth(next.year, next.month),
    ),
  }
}
