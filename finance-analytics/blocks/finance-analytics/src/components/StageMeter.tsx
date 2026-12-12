type Props = {
  filled: number
  total?: number
  tone?: "signal" | "normal"
}

/** Four-segment progress meter (site StageMeter). */
export function StageMeter({ filled, total = 4, tone = "normal" }: Props) {
  const n = Math.max(0, Math.min(total, Math.round(filled)))
  return (
    <span className={`stage-meter tone-${tone}`} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < n ? "seg on" : "seg"} />
      ))}
    </span>
  )
}

export function meterFromRatio(ratio: number): { filled: number; tone: "signal" | "normal" } {
  if (!Number.isFinite(ratio) || ratio <= 0) return { filled: 0, tone: "normal" }
  if (ratio > 1) return { filled: 4, tone: "signal" }
  return { filled: Math.max(1, Math.ceil(ratio * 4)), tone: "normal" }
}

export function meterFromProgress(current: number, total: number): number {
  if (total <= 0 || current <= 0) return 0
  return Math.min(4, Math.max(0, Math.ceil((current / total) * 4)))
}
