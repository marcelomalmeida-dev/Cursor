import { formatDayPt } from "../../../shared/dates.ts"

/** "14 a 17 fev", "30 abr a 2 mai". */
export function rangeShort(from: string, to: string): string {
  const left = formatDayPt(from).split(", ")[1] ?? from
  const right = formatDayPt(to).split(", ")[1] ?? to
  if (left === right) return left
  const [leftDay, leftMonth] = left.split(" ")
  return leftMonth === right.split(" ")[1] ? `${leftDay} a ${right}` : `${left} a ${right}`
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}
