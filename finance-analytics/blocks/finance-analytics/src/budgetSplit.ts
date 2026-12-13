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
export function priorClosedMonths(monthKey: string, count = 12): string[] {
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

export type UnbudgetedCatAvg = { name: string; avg: number }

/**
 * Per-category average of unbudgeted spend over the last `lookback` closed months.
 * Average = category sum / months with any DB movement (≤ lookback), so an annual
 * spike is diluted across the window.
 */
export function unbudgetedCategoryAvgs(
  monthKey: string,
  goalsByName: Map<string, number | null>,
  gastos: MoneyRow[],
  lookback = 12,
): UnbudgetedCatAvg[] {
  const months = priorClosedMonths(monthKey, lookback)
  let monthsWithMoves = 0
  const byCat = new Map<string, number>()

  for (const key of months) {
    const rows = gastos.filter((r) => r.date.startsWith(key))
    if (rows.length === 0) continue
    monthsWithMoves += 1
    const { unbudgeted } = splitByGoal(rows, goalsByName)
    for (const r of unbudgeted) {
      byCat.set(r.label, (byCat.get(r.label) ?? 0) + r.valor)
    }
  }

  if (monthsWithMoves === 0) return []

  const list: UnbudgetedCatAvg[] = []
  for (const [name, total] of byCat) {
    list.push({ name, avg: total / monthsWithMoves })
  }
  list.sort((a, b) => b.avg - a.avg)
  return list
}

/**
 * Sum of per-category unbudgeted averages (12-month window by default).
 */
export function avgUnbudgetedMonthly(
  monthKey: string,
  goalsByName: Map<string, number | null>,
  gastos: MoneyRow[],
  lookback = 12,
): number {
  return sumValor(
    unbudgetedCategoryAvgs(monthKey, goalsByName, gastos, lookback).map(
      (c) => ({ valor: c.avg }),
    ),
  )
}

/** Automatic monthly budget = goals + unbudgeted category averages. */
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

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * Habitual cumulative spend profile (length = days in monthKey).
 * From prior 6 closed months; linear fallback.
 */
export function paceProfile(
  gastos: MoneyRow[],
  monthKeyStr: string,
): number[] {
  const [cy, cm] = monthKeyStr.split("-").map(Number)
  const N = daysInMonth(cy, cm)
  const linear = Array.from({ length: N }, (_, i) => (i + 1) / N)

  const priors = priorClosedMonths(monthKeyStr, 6)
  const samples: number[][] = []

  for (const key of priors) {
    const [y, m] = key.split("-").map(Number)
    const D = daysInMonth(y, m)
    const rows = gastos.filter((r) => r.date.startsWith(key))
    let total = 0
    const byDay = new Array(D + 1).fill(0)
    for (const r of rows) {
      const d = Number(r.date.slice(8, 10))
      if (d >= 1 && d <= D) {
        byDay[d] += r.valor
        total += r.valor
      }
    }
    if (total <= 0) continue
    let cum = 0
    const frac = new Array(D)
    for (let d = 1; d <= D; d++) {
      cum += byDay[d]
      frac[d - 1] = cum / total
    }
    const mapped = new Array(N)
    for (let i = 0; i < N; i++) {
      const src = Math.min(D, Math.max(1, Math.round(((i + 1) / N) * D)))
      mapped[i] = frac[src - 1]
    }
    samples.push(mapped)
  }

  if (samples.length === 0) return linear

  const out = new Array(N)
  for (let i = 0; i < N; i++) {
    let s = 0
    for (const sample of samples) s += sample[i]
    out[i] = s / samples.length
  }
  for (let i = 1; i < N; i++) {
    if (out[i] < out[i - 1]) out[i] = out[i - 1]
  }
  if (out[N - 1] > 0) {
    const last = out[N - 1]
    for (let i = 0; i < N; i++) out[i] /= last
  }
  return out
}

export function paceAtDay(
  budget: number,
  profile: number[],
  dayIndex: number,
): number {
  if (budget <= 0 || profile.length === 0) return 0
  const i = Math.max(0, Math.min(profile.length - 1, dayIndex))
  return budget * profile[i]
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
  unbudgetedCats: UnbudgetedCatAvg[]
} {
  const unbudgetedCats = unbudgetedCategoryAvgs(monthKey, goalsByName, gastos)
  const unbudgetedAvg = sumValor(unbudgetedCats.map((c) => ({ valor: c.avg })))
  const auto = sumMonthlyGoals(goalsByName) + unbudgetedAvg
  if (manual != null && Number.isFinite(manual) && manual > 0) {
    return { budget: manual, mode: "manual", auto, unbudgetedAvg, unbudgetedCats }
  }
  return { budget: auto, mode: "auto", auto, unbudgetedAvg, unbudgetedCats }
}
