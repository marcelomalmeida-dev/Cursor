import { formatDayPt, inclusiveDays, ymd } from "../../../shared/dates.ts"
import { formatEuro } from "../../../shared/money.ts"

/** "14 a 17 fev", "30 abr a 2 mai". */
export function rangeShort(from: string, to: string): string {
  const left = formatDayPt(from).split(", ")[1] ?? from
  const right = formatDayPt(to).split(", ")[1] ?? to
  if (left === right) return left
  const [leftDay, leftMonth] = left.split(" ")
  return leftMonth === right.split(" ")[1] ? `${leftDay} a ${right}` : `${left} a ${right}`
}

/** "6 a 12 mai 2027", "30 dez 2026 a 2 jan 2027". */
export function rangeYear(start: string | null, end: string | null): string {
  const from = ymd(start)
  if (!from) return "Sem datas"
  const to = ymd(end) ?? from
  const [first, last] = [from.slice(0, 4), to.slice(0, 4)]
  return first === last
    ? `${rangeShort(from, to)} ${last}`
    : `${rangeShort(from, from)} ${first} a ${rangeShort(to, to)} ${last}`
}

/** "6 a 12 mai 2027 · 7 dias · 3 pessoas". */
export function tripLine(trip: { start: string | null; end: string | null; people: number | null }): string {
  const days = trip.end ? inclusiveDays(trip.start, trip.end) : null
  return [
    rangeYear(trip.start, trip.end),
    days ? plural(days, "dia", "dias") : null,
    trip.people ? plural(trip.people, "pessoa", "pessoas") : null,
  ]
    .filter(Boolean)
    .join(" · ")
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** Whole prices read better without the cents. */
export function euro(value: number): string {
  return formatEuro(value).replace(",00", "")
}

/** "Museu (Porto antigo)" and "Desfile — Praça Central" read as a name with a detail under it. */
export function nameParts(name: string): { main: string; detail: string | null } {
  const whole = name.trim()
  const match = /^([^(]+?)\s*\(([^()]+)\)$/.exec(whole) ?? /^(.+?)\s+[—–]\s+(.+)$/.exec(whole)
  return match ? { main: match[1]!, detail: match[2]! } : { main: whole, detail: null }
}
