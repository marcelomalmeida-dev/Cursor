import { useEffect, useRef, useState } from "react"
import { priorClosedMonths } from "./autoBudget"
import { GASTOS, MAX_IN_FLIGHT, mergeRows, onceQuery, runPool } from "./gastosQuery"
import { monthRangesFor, resolveRange } from "./period"
import type { MoneyRow, PeriodState } from "./types"

export type LookbackStatus = "loading" | "ready" | "partial"

export type Lookback = { rows: MoneyRow[]; status: LookbackStatus }

/**
 * Gastos from the 12 closed months before the period (for autoBudget and the
 * habitual pace). One query per month: a single 12-month query passes the
 * 999-row limit and silently drops rows.
 */
export function useLookbackGastos(period: PeriodState): Lookback {
  const firstKey = resolveRange(period).start.slice(0, 7)
  const [state, setState] = useState<Lookback>({ rows: [], status: "loading" })
  const gen = useRef(0)

  useEffect(() => {
    const my = ++gen.current
    setState({ rows: [], status: "loading" })
    const ranges = monthRangesFor(priorClosedMonths(firstKey, 12))
    const tasks = ranges.map((r) => () => onceQuery(GASTOS, r))
    void runPool(tasks, MAX_IN_FLIGHT, () => {}).then((snaps) => {
      if (gen.current !== my) return
      const merged = mergeRows(snaps, "categoria")
      const incomplete = merged.hasMore || merged.errors.length > 0
      setState({ rows: merged.rows, status: incomplete ? "partial" : "ready" })
    })
  }, [firstKey])

  return state
}
