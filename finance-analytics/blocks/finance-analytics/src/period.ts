import type {
  DateRange,
  HorizonMonths,
  PeriodMode,
  PeriodState,
} from "./types"

/** Three-letter pt-PT month abbreviations (no dot, lowercase). */
export const MONTHS_PT_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const

/** @deprecated Prefer MONTHS_PT_SHORT — kept as alias for existing call sites. */
export const MONTHS_PT = MONTHS_PT_SHORT

export const MONTHS_PT_LONG = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

/** Local calendar YYYY-MM-DD (no timezone shift). */
export function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`
}

export function todayParts(now = new Date()): {
  year: number
  month: number
  day: number
} {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  }
}

export function defaultPeriod(now = new Date()): PeriodState {
  const { year, month } = todayParts(now)
  const start = ymd(year, month, 1)
  return {
    mode: "month",
    month,
    year,
    customStart: start,
    customEnd: ymd(year, month, daysInMonth(year, month)),
  }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function addMonths(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const idx = year * 12 + (month - 1) + delta
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 }
}

export function quarterOf(month: number): number {
  return Math.ceil(month / 3)
}

export function resolveRange(period: PeriodState): DateRange {
  const { mode, year, month } = period
  if (mode === "month") {
    const start = ymd(year, month, 1)
    const next = addMonths(year, month, 1)
    return { start, endExclusive: ymd(next.year, next.month, 1) }
  }
  if (mode === "quarter") {
    const q = quarterOf(month)
    const startMonth = (q - 1) * 3 + 1
    const start = ymd(year, startMonth, 1)
    const next = addMonths(year, startMonth, 3)
    return { start, endExclusive: ymd(next.year, next.month, 1) }
  }
  if (mode === "year") {
    return {
      start: ymd(year, 1, 1),
      endExclusive: ymd(year + 1, 1, 1),
    }
  }
  // custom: inclusive end → exclusive next day
  const end = period.customEnd || period.customStart
  const start = period.customStart || end
  const [ey, em, ed] = end.split("-").map(Number)
  const nextDay = new Date(ey, em - 1, ed + 1)
  return {
    start: start <= end ? start : end,
    endExclusive: ymd(
      nextDay.getFullYear(),
      nextDay.getMonth() + 1,
      nextDay.getDate(),
    ),
  }
}

/** One calendar month per overlapping chunk (for Gastos 999 cap). */
export function monthChunks(range: DateRange): DateRange[] {
  const chunks: DateRange[] = []
  let [y, m] = range.start.split("-").map(Number)
  const end = range.endExclusive
  for (let i = 0; i < 120; i++) {
    const start = ymd(y, m, 1)
    const next = addMonths(y, m, 1)
    const endExclusive = ymd(next.year, next.month, 1)
    const chunkStart = start < range.start ? range.start : start
    const chunkEnd = endExclusive > end ? end : endExclusive
    if (chunkStart < chunkEnd) {
      chunks.push({ start: chunkStart, endExclusive: chunkEnd })
    }
    if (endExclusive >= end) break
    y = next.year
    m = next.month
  }
  return chunks
}

export function shouldChunkGastos(mode: PeriodMode, range: DateRange): boolean {
  if (mode === "year") return true
  if (mode === "month") return false
  return monthChunks(range).length > 1
}

export function rangeLabel(period: PeriodState, range: DateRange): string {
  if (period.mode === "month") {
    return `${MONTHS_PT[period.month - 1]} ${period.year}`
  }
  if (period.mode === "quarter") {
    return `T${quarterOf(period.month)} ${period.year}`
  }
  if (period.mode === "year") {
    return String(period.year)
  }
  return `${range.start} → ${period.customEnd}`
}

/** Anchor month for trailing 3/6/12 charts (model A). */
export function horizonAnchor(period: PeriodState): {
  year: number
  month: number
} {
  if (period.mode === "custom") {
    const end = period.customEnd || period.customStart
    const [y, m] = end.split("-").map(Number)
    return { year: y, month: m }
  }
  if (period.mode === "quarter") {
    return { year: period.year, month: quarterOf(period.month) * 3 }
  }
  if (period.mode === "year") {
    return { year: period.year, month: 12 }
  }
  return { year: period.year, month: period.month }
}

/** Trailing N calendar months ending at anchor (inclusive). */
export function trailingHorizonRange(
  year: number,
  month: number,
  months: HorizonMonths,
): DateRange {
  const start = addMonths(year, month, -(months - 1))
  const endNext = addMonths(year, month, 1)
  return {
    start: ymd(start.year, start.month, 1),
    endExclusive: ymd(endNext.year, endNext.month, 1),
  }
}

export function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`
}

/** Clip exclusive end to tomorrow when "today" sits inside the range. */
export function clipRangeToToday(
  range: DateRange,
  now = new Date(),
): DateRange {
  const { year, month, day } = todayParts(now)
  const today = ymd(year, month, day)
  if (today < range.start || today >= range.endExclusive) return range
  const next = new Date(year, month - 1, day + 1)
  return {
    start: range.start,
    endExclusive: ymd(
      next.getFullYear(),
      next.getMonth() + 1,
      next.getDate(),
    ),
  }
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS_PT[month - 1]} ${year}`
}

const STORAGE_KEY = "finance-analytics:v1"

export function loadPersisted(
  pageKey: string,
): { period: PeriodState; tab: string } | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:${pageKey}`)
    if (!raw) return null
    return JSON.parse(raw) as { period: PeriodState; tab: string }
  } catch {
    return null
  }
}

export function persistState(
  pageKey: string,
  period: PeriodState,
  tab: string,
): void {
  try {
    localStorage.setItem(
      `${STORAGE_KEY}:${pageKey}`,
      JSON.stringify({ period, tab }),
    )
  } catch {
    // ignore quota / private mode
  }
}

/** One calendar-month range per YYYY-MM key, contiguous and in order. */
export function monthRangesFor(keys: string[]): DateRange[] {
  return keys.map((key) => {
    const [y, m] = key.split("-").map(Number)
    const ny = m === 12 ? y + 1 : y
    const nm = m === 12 ? 1 : m + 1
    return {
      start: `${key}-01`,
      endExclusive: `${ny}-${String(nm).padStart(2, "0")}-01`,
    }
  })
}

