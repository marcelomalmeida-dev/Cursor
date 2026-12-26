import { formatDayPt, ymd } from "../../../shared/dates.ts"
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

/** What a closed list of journeys says about itself. */
export function rideSummary(rides: Array<{ day: string | null; time: string | null }>, days: string[]): string | null {
  if (!rides.length) return null
  const out = rides.find((ride) => ride.time && ride.day === days[0])
  const back = days.length > 1 ? [...rides].reverse().find((ride) => ride.time && ride.day === days[days.length - 1]) : undefined
  const text = [out && `ida às ${out.time}`, back && `volta às ${back.time}`].filter(Boolean).join(", ")
  return text ? text[0]!.toUpperCase() + text.slice(1) : plural(rides.length, "reserva", "reservas")
}
