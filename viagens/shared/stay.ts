import { ymd } from "./dates.ts"
import type { TripPhase } from "./tripStatus.ts"

export type StayRow = {
  id: string
  name: string
  address: string | null
  checkIn: string | null
  checkOut: string | null
  conditions: string | null
  status: string | null
  price: number | null
  paid: number | null
}

export function coversNight(stay: StayRow, night: string): boolean {
  const checkIn = ymd(stay.checkIn)
  if (!checkIn) return false
  const checkOut = ymd(stay.checkOut)
  if (!checkOut) return checkIn === night
  return checkIn <= night && night < checkOut
}

function byCheckIn(a: StayRow, b: StayRow): number {
  const left = ymd(a.checkIn) ?? "9999-99-99"
  const right = ymd(b.checkIn) ?? "9999-99-99"
  return left < right ? -1 : left > right ? 1 : a.name.localeCompare(b.name, "pt")
}

/**
 * Ongoing: tonight's stay. Future: next stay. Past: last stay.
 * Empty list returns null so the UI can show the 2027 empty state.
 */
export function pickStay(
  stays: StayRow[],
  phase: TripPhase,
  today: string,
): StayRow | null {
  if (stays.length === 0) return null
  const ordered = [...stays].sort(byCheckIn)
  if (phase === "ongoing") {
    const tonight = ordered.find((stay) => coversNight(stay, today))
    if (tonight) return tonight
    const upcoming = ordered.find((stay) => {
      const checkIn = ymd(stay.checkIn)
      return checkIn !== null && checkIn >= today
    })
    return upcoming ?? ordered[ordered.length - 1] ?? null
  }
  if (phase === "past") return ordered[ordered.length - 1] ?? null
  return ordered[0] ?? null
}
