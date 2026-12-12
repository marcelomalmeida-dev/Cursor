import {
  clipRangeToToday,
  monthChunks,
  monthKey,
  monthLabel,
  resolveRange,
  ymd,
} from "./period"
import type { DateRange, MonthBucket, MoneyRow, PeriodState } from "./types"

export type TrendPoint = {
  key: string
  label: string
  /** Long label for tooltips (e.g. "out 2025") */
  tipLabel: string
  entradas: number
  saidas: number
  /** Daily: cumulative net. Monthly grain: that month's saldo (entradas − saídas). */
  saldo: number
  /** Cumulative saídas from period start through this point */
  saidasCum: number
}

export { clipRangeToToday }

/** Build trend series from already-loaded period rows (follows main filter). */
export function buildTrendSeries(
  period: PeriodState,
  gastos: MoneyRow[],
  entradas: MoneyRow[],
  now = new Date(),
): { points: TrendPoint[]; grain: "day" | "month"; months: MonthBucket[] } {
  const raw = resolveRange(period)
  const range = clipRangeToToday(raw, now)
  const chunks = monthChunks(range)

  if (period.mode === "month" || chunks.length <= 1) {
    const points = buildDaily(range, gastos, entradas)
    const months = buildMonthlyBuckets(chunks, gastos, entradas)
    return { points, grain: "day", months }
  }

  const months = buildMonthlyBuckets(chunks, gastos, entradas)
  let saidasCum = 0
  const points: TrendPoint[] = months.map((m) => {
    saidasCum += m.saidas
    return {
      key: m.key,
      label: m.label,
      tipLabel: m.label,
      entradas: m.entradas,
      saidas: m.saidas,
      saldo: m.saldo,
      saidasCum,
    }
  })
  return { points, grain: "month", months }
}

function buildDaily(
  range: DateRange,
  gastos: MoneyRow[],
  entradas: MoneyRow[],
): TrendPoint[] {
  const byDay = new Map<string, TrendPoint>()
  const endEx = range.endExclusive
  let [y, m, d] = range.start.split("-").map(Number)
  for (let i = 0; i < 40; i++) {
    const key = ymd(y, m, d)
    if (key >= endEx) break
    byDay.set(key, {
      key,
      label: String(d).padStart(2, "0"),
      tipLabel: key,
      entradas: 0,
      saidas: 0,
      saldo: 0,
      saidasCum: 0,
    })
    const next = new Date(y, m - 1, d + 1)
    y = next.getFullYear()
    m = next.getMonth() + 1
    d = next.getDate()
  }
  for (const row of gastos) {
    const p = byDay.get(row.date)
    if (!p) continue
    p.saidas += row.valor
  }
  for (const row of entradas) {
    const p = byDay.get(row.date)
    if (!p) continue
    p.entradas += row.valor
  }
  let net = 0
  let saidasCum = 0
  const points = [...byDay.values()]
  for (const p of points) {
    net += p.entradas - p.saidas
    saidasCum += p.saidas
    p.saldo = net
    p.saidasCum = saidasCum
  }
  return points
}

function buildMonthlyBuckets(
  chunks: DateRange[],
  gastos: MoneyRow[],
  entradas: MoneyRow[],
): MonthBucket[] {
  const buckets: MonthBucket[] = chunks.map((c) => {
    const [y, m] = c.start.split("-").map(Number)
    return {
      key: monthKey(y, m),
      year: y,
      month: m,
      label: monthLabel(y, m),
      entradas: 0,
      saidas: 0,
      saldo: 0,
      entradaCount: 0,
      saidaCount: 0,
    }
  })
  if (buckets.length === 0) return []
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  for (const row of gastos) {
    const b = byKey.get(row.date.slice(0, 7))
    if (!b) continue
    b.saidas += row.valor
    b.saidaCount += 1
  }
  for (const row of entradas) {
    const b = byKey.get(row.date.slice(0, 7))
    if (!b) continue
    b.entradas += row.valor
    b.entradaCount += 1
  }
  for (const b of buckets) b.saldo = b.entradas - b.saidas
  return buckets
}

export function monthCountInRange(range: DateRange): number {
  return Math.max(1, monthChunks(range).length)
}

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

export { splitByGoal, sumValor } from "./budgetSplit"
