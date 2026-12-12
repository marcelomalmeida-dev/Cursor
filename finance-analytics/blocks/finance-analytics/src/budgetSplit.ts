import type { MoneyRow } from "./types"

/** Sum of monthly category objectives (categories without a goal are skipped). */
export function sumMonthlyGoals(
  goalsByName: Map<string, number | null>,
): number {
  let t = 0
  for (const v of goalsByName.values()) {
    if (v != null && v > 0) t += v
  }
  return t
}

/**
 * Split gastos into categories that have a monthly goal vs those without.
 */
export function splitByGoal(
  gastos: MoneyRow[],
  goalsByName: Map<string, number | null>,
): { budgeted: MoneyRow[]; unbudgeted: MoneyRow[] } {
  const budgeted: MoneyRow[] = []
  const unbudgeted: MoneyRow[] = []
  for (const row of gastos) {
    const g = goalsByName.get(row.label.toLocaleLowerCase("pt-PT"))
    if (g != null && g > 0) budgeted.push(row)
    else unbudgeted.push(row)
  }
  return { budgeted, unbudgeted }
}

export function sumValor(rows: { valor: number }[]): number {
  let t = 0
  for (const r of rows) t += r.valor
  return t
}

/** Previous N closed calendar months before `monthKey` (YYYY-MM), newest last. */
export function priorClosedMonths(monthKey: string, count = 6): string[] {
  const [y0, m0] = monthKey.split("-").map(Number)
  const out: string[] = []
  let y = y0
  let m = m0
  for (let i = 0; i < count; i++) {
    m -= 1
    if (m < 1) {
      m = 12
      y -= 1
    }
    out.push(`${y}-${String(m).padStart(2, "0")}`)
  }
  return out.reverse()
}

/**
 * Average monthly spend in categories without a goal, over the last 6 closed
 * months before `monthKey`. Only months with any movements count. No history → 0.
 */
export function avgUnbudgetedMonthly(
  monthKey: string,
  goalsByName: Map<string, number | null>,
  gastos: MoneyRow[],
  lookback = 6,
): number {
  const months = priorClosedMonths(monthKey, lookback)
  const withMoves: number[] = []
  for (const key of months) {
    const rows = gastos.filter((r) => r.date.startsWith(key))
    if (rows.length === 0) continue
    const { unbudgeted } = splitByGoal(rows, goalsByName)
    withMoves.push(sumValor(unbudgeted))
  }
  if (withMoves.length === 0) return 0
  return sumValor(withMoves.map((v) => ({ valor: v }))) / withMoves.length
}

/**
 * Automatic monthly budget = sum of category goals + 6-month avg of
 * unbudgeted category spend.
 */
export function autoBudget(
  monthKey: string,
  goalsByName: Map<string, number | null>,
  gastos: MoneyRow[],
): number {
  return (
    sumMonthlyGoals(goalsByName) +
    avgUnbudgetedMonthly(monthKey, goalsByName, gastos)
  )
}

export type MonthBudgetMode = "auto" | "manual"

export function resolveMonthBudget(
  monthKey: string,
  goalsByName: Map<string, number | null>,
  gastos: MoneyRow[],
  manual: number | null | undefined,
): {
  budget: number
  mode: MonthBudgetMode
  auto: number
  unbudgetedAvg: number
} {
  const unbudgetedAvg = avgUnbudgetedMonthly(monthKey, goalsByName, gastos)
  const auto = sumMonthlyGoals(goalsByName) + unbudgetedAvg
  if (manual != null && Number.isFinite(manual) && manual > 0) {
    return { budget: manual, mode: "manual", auto, unbudgetedAvg }
  }
  return { budget: auto, mode: "auto", auto, unbudgetedAvg }
}
