import {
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
  entradas: number
  saidas: number
  saldo: number
}

/** Build trend series from already-loaded period rows (follows main filter). */
export function buildTrendSeries(
  period: PeriodState,
  gastos: MoneyRow[],
  entradas: MoneyRow[],
): { points: TrendPoint[]; grain: "day" | "month"; months: MonthBucket[] } {
  const range = resolveRange(period)
  const chunks = monthChunks(range)

  if (period.mode === "month" || chunks.length <= 1) {
    const points = buildDaily(range, gastos, entradas)
    const months = buildMonthlyBuckets(chunks, gastos, entradas)
    return { points, grain: "day", months }
  }

  const months = buildMonthlyBuckets(chunks, gastos, entradas)
  const points: TrendPoint[] = months.map((m) => ({
    key: m.key,
    label: m.label,
    entradas: m.entradas,
    saidas: m.saidas,
    saldo: m.saldo,
  }))
  return { points, grain: "month", months }
}

function buildDaily(
  range: DateRange,
  gastos: MoneyRow[],
  entradas: MoneyRow[],
): TrendPoint[] {
  const byDay = new Map<string, TrendPoint>()
  const start = range.start
  const endEx = range.endExclusive
  // Walk days in range
  let [y, m, d] = start.split("-").map(Number)
  for (let i = 0; i < 40; i++) {
    const key = ymd(y, m, d)
    if (key >= endEx) break
    byDay.set(key, {
      key,
      label: String(d),
      entradas: 0,
      saidas: 0,
      saldo: 0,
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
  for (const p of byDay.values()) {
    p.saldo = p.entradas - p.saidas
  }
  return [...byDay.values()]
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
  // Ensure contiguous months even if chunks were partial
  if (buckets.length === 0 && chunks.length === 0) {
    return []
  }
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
