import { inclusiveDays, ymd } from "./dates.ts"

export type TripPhase = "empty" | "future" | "ongoing" | "past"

export type TripStatus = {
  phase: TripPhase
  label: string
  dayIndex: number | null
  dayCount: number | null
  daysUntil: number | null
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  )
}

export function tripStatus(
  start: string | null,
  end: string | null,
  today: string,
): TripStatus {
  const from = ymd(start)
  if (!from) {
    return {
      phase: "empty",
      label: "Sem datas",
      dayIndex: null,
      dayCount: null,
      daysUntil: null,
    }
  }
  const to = ymd(end) ?? from
  const dayCount = inclusiveDays(from, to)
  if (today < from) {
    const daysUntil = daysBetween(today, from)
    return {
      phase: "future",
      label: daysUntil === 1 ? "Falta 1 dia" : `Faltam ${daysUntil} dias`,
      dayIndex: null,
      dayCount,
      daysUntil,
    }
  }
  if (today > to) {
    return {
      phase: "past",
      label: "Concluída",
      dayIndex: dayCount,
      dayCount,
      daysUntil: 0,
    }
  }
  const dayIndex = daysBetween(from, today) + 1
  return {
    phase: "ongoing",
    label: `Dia ${dayIndex} de ${dayCount ?? dayIndex}`,
    dayIndex,
    dayCount,
    daysUntil: 0,
  }
}
