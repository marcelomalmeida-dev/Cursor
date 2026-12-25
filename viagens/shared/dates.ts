const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const MONTHS = [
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
]

export type DateValue = {
  start: string
  end: string | null
  hasTime: boolean
}

export function ymd(value: string | null | undefined): string | null {
  if (!value) return null
  const day = value.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

export function hasTime(value: string | null | undefined): boolean {
  return Boolean(value && value.includes("T"))
}

export function timeLabel(value: string | null | undefined): string | null {
  if (!hasTime(value) || !value) return null
  const match = value.match(/T(\d{2}):(\d{2})/)
  return match ? `${match[1]}:${match[2]}` : null
}

export function parseDateValue(
  start: string | null | undefined,
  end?: string | null,
): DateValue | null {
  if (!start) return null
  return {
    start,
    end: end ?? null,
    hasTime: hasTime(start) || hasTime(end),
  }
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function compareYmd(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Inclusive day count: 21 a 27 de abril conta 7 dias. */
export function inclusiveDays(start: string | null, end: string | null): number | null {
  const from = ymd(start)
  if (!from) return null
  const to = ymd(end) ?? from
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)
  if (!Number.isFinite(ms) || ms < 0) return 1
  return Math.round(ms / 86_400_000) + 1
}

export function eachDay(start: string, end: string): string[] {
  const days: string[] = []
  let cursor = start
  const last = end < start ? start : end
  while (cursor <= last) {
    days.push(cursor)
    cursor = addDays(cursor, 1)
    if (days.length > 60) break
  }
  return days
}

export function formatDayPt(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  const weekday = WEEKDAYS[date.getUTCDay()]
  const month = MONTHS[date.getUTCMonth()]
  return `${weekday}, ${date.getUTCDate()} ${month}`
}

export function formatRangePt(start: string | null, end: string | null): string {
  const from = ymd(start)
  if (!from) return "Sem datas"
  const to = ymd(end)
  if (!to || to === from) return formatDayPt(from)
  return `${formatDayPt(from)} – ${formatDayPt(to)}`
}

export function formatStayWhen(start: string | null, end: string | null): string {
  if (!start) return "—"
  const startDay = ymd(start)
  const endDay = ymd(end)
  const startTime = timeLabel(start)
  const endTime = timeLabel(end)
  const left = startDay
    ? `${formatDayPt(startDay)}${startTime ? ` · ${startTime}` : ""}`
    : "—"
  if (!endDay) return left
  const right = `${formatDayPt(endDay)}${endTime ? ` · ${endTime}` : ""}`
  return `${left} → ${right}`
}

export function todayYmd(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Notion shows a time in the reader's zone. A value that carries a zone or offset becomes that
 * same wall clock, so the rest of the code can read the digits as they are.
 */
export function localClock(value: string | null, timeZone: string): string | null {
  if (!value || !/T.*(Z|[+-]\d{2}:?\d{2})$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  // Swedish writes dates as 2027-04-22 10:30:00.
  return date.toLocaleString("sv-SE", { timeZone }).replace(" ", "T")
}
