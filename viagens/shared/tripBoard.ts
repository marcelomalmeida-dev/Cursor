import { addDays, ymd } from "./dates.ts"
import type { TransportRow } from "./nextTrip.ts"
import { coversNight, type StayRow } from "./stay.ts"

/** Nights in a row with the same bed, or with none. `first` counts from the first day of the trip. */
export type NightBar = { stay: StayRow | null; first: number; nights: number; from: string; to: string }

export function nightBars(args: { days: string[]; stays: StayRow[]; today: string }): NightBar[] {
  const bars: NightBar[] = []
  args.days.slice(0, -1).forEach((night, index) => {
    const stay = args.stays.find((row) => coversNight(row, night)) ?? null
    if (!stay && night < args.today) return
    const last = bars[bars.length - 1]
    if (last && last.to === night && last.stay === stay) {
      last.nights += 1
      last.to = addDays(night, 1)
    } else bars.push({ stay, first: index, nights: 1, from: night, to: addDays(night, 1) })
  })
  return bars
}

/** Bookings with no date, or outside the days and nights that are drawn. */
export function outsideBoard(args: {
  days: string[]
  stays: StayRow[]
  transports: TransportRow[]
  today: string
}): { stays: StayRow[]; transports: TransportRow[] } {
  const shown = new Set(nightBars(args).map((bar) => bar.stay))
  const drawn = (value: string | null) => args.days.includes(ymd(value) ?? "")
  return {
    stays: args.stays.filter((stay) => !shown.has(stay)),
    transports: args.transports.filter((row) => !drawn(row.start) && !drawn(row.end)),
  }
}
