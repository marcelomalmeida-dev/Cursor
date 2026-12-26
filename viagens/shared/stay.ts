import { ymd } from "./dates.ts"

export type StayRow = {
  id: string
  name: string
  address: string | null
  lat?: number | null
  lon?: number | null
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
