import { NEAR_RATIO } from "../goalBar"

type Props = {
  filled?: number
  total?: number
  tone?: "data" | "near" | "bad" | "normal"
  ratio?: number | null
  /** Continuous thin bar instead of segments (year / long ranges). */
  continuous?: boolean
  className?: string
}

/**
 * Progress meter.
 * DENTRO: --data · PERTO (≥85%): --bright · PASSOU: --bad
 * Month: 4 segs · Quarter: N months · Year/long: continuous bar
 */
export function StageMeter({
  filled,
  total = 4,
  tone,
  ratio,
  continuous = false,
  className = "",
}: Props) {
  const fromRatio =
    filled == null && ratio !== undefined ? meterFromRatio(ratio) : null
  const n = Math.max(
    0,
    Math.min(total, Math.round(filled ?? fromRatio?.filled ?? 0)),
  )
  const resolvedTone = tone ?? fromRatio?.tone ?? "data"
  const pct = continuous
    ? Math.min(100, Math.max(0, ((filled ?? 0) / Math.max(total, 1)) * 100))
    : 0

  if (continuous) {
    return (
      <span
        className={`stage-bar tone-${resolvedTone}${className ? ` ${className}` : ""}`}
        aria-hidden
      >
        <i className="stage-bar-fill" style={{ width: `${pct}%` }} />
      </span>
    )
  }

  return (
    <span
      className={`stage-meter tone-${resolvedTone}${className ? ` ${className}` : ""}`}
      aria-hidden
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < n ? "seg on" : "seg"} />
      ))}
    </span>
  )
}

export function meterFromRatio(
  ratio: number | null,
): { filled: number; tone: "data" | "near" | "bad" } {
  if (ratio == null || !Number.isFinite(ratio) || ratio <= 0) {
    return { filled: 0, tone: "data" }
  }
  if (ratio > 1) return { filled: 4, tone: "bad" }
  if (ratio >= NEAR_RATIO) {
    return { filled: Math.min(3, Math.max(1, Math.ceil(ratio * 4))), tone: "near" }
  }
  return { filled: Math.max(1, Math.ceil(ratio * 4)), tone: "data" }
}

export function meterFromProgress(current: number, total: number): number {
  if (total <= 0 || current <= 0) return 0
  return Math.min(total, Math.max(0, Math.ceil((current / total) * total)))
}
