/** Track fill to goal (80% of width) + excess in the last 20%, scaled to period max. */
export function goalBarWidths(
  ratio: number,
  maxRatio: number,
): { fill: number; excess: number } {
  if (!Number.isFinite(ratio) || ratio <= 0) return { fill: 0, excess: 0 }
  const fill = Math.min(ratio, 1) * 80
  if (ratio <= 1) return { fill, excess: 0 }
  const maxExcess = Math.max(
    0,
    (Number.isFinite(maxRatio) ? maxRatio : ratio) - 1,
  )
  if (maxExcess <= 0) return { fill, excess: 0 }
  return { fill, excess: Math.min(20, ((ratio - 1) / maxExcess) * 20) }
}

export type GoalLed = "off" | "mid" | "over" | "none"

export function ledFor(ratio: number, hasGoal: boolean): GoalLed {
  if (!hasGoal) return "none"
  if (ratio > 1) return "over"
  if (ratio >= 0.8) return "mid"
  return "off"
}

export function statusLabel(led: GoalLed, overMonths?: string): string {
  if (led === "over") return overMonths ? `PASSOU ${overMonths}` : "PASSOU"
  if (led === "mid") return "PERTO"
  if (led === "off") return "DENTRO"
  return "SEM OBJETIVO"
}

export function statusRank(led: GoalLed): number {
  if (led === "over") return 0
  if (led === "mid") return 1
  if (led === "off") return 2
  return 3
}
