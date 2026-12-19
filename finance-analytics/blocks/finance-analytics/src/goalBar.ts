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

/** Perto threshold: ≥ 85% of goal (matches StageMeter NEAR). */
export const NEAR_RATIO = 0.85

export function ledFor(ratio: number, hasGoal: boolean): GoalLed {
  if (!hasGoal) return "none"
  if (!Number.isFinite(ratio)) return "none"
  if (ratio > 1) return "over"
  if (ratio >= NEAR_RATIO) return "mid"
  return "off"
}

export type StatusTone = "data" | "near" | "bad" | "muted"

export type StatusInfo = {
  text: string
  tone: StatusTone
  led: GoalLed
}

/** Sentence-case status for budget tiles (Passou / Perto / Dentro / Sem objetivo). */
export function statusLabel(
  spent: number,
  goal: number | null | undefined,
): StatusInfo {
  if (goal == null || !(goal > 0)) {
    return { text: "Sem objetivo", tone: "muted", led: "none" }
  }
  const ratio = spent / goal
  const led = ledFor(ratio, true)
  const pct = Math.round(ratio * 100)
  if (led === "over") {
    const over = Math.round(((spent - goal) / goal) * 100)
    return { text: `Passou · +${over}%`, tone: "bad", led }
  }
  if (led === "mid") {
    return { text: `Perto · ${pct}%`, tone: "near", led }
  }
  return { text: `Dentro · ${pct}%`, tone: "data", led }
}

export function statusRank(led: GoalLed): number {
  if (led === "over") return 0
  if (led === "mid") return 1
  if (led === "off") return 2
  return 3
}

/** Dot class for status tone. */
export function statusDotClass(tone: StatusTone): string {
  if (tone === "bad") return "led-over"
  if (tone === "near") return "led-mid"
  if (tone === "data") return "led-data"
  return "led-none"
}
