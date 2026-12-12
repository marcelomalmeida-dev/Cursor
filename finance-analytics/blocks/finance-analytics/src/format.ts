const pct = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 1,
})

/** Absolute pt-PT currency without sign ("2.028,52 €"). */
export function formatEuroAbs(value: number): string {
  const [intPart, frac] = Math.abs(value).toFixed(2).split(".")
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return `${grouped},${frac} €`
}

/** pt-PT currency with forced thousands grouping ("5.567,45 €"). */
export function formatEuro(value: number): string {
  const sign = value < 0 ? "−" : ""
  return `${sign}${formatEuroAbs(value)}`
}

/**
 * Parse pt-PT / loose decimal input ("1.250,50" → 1250.5).
 * Returns null for empty/invalid.
 */
export function parseEuroInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  let s = trimmed.replace(/\s/g, "").replace(/€/g, "")
  // Dot as thousands, comma as decimal (pt-PT)
  if (s.includes(",") && s.includes(".")) {
    s = s.replace(/\./g, "").replace(",", ".")
  } else if (s.includes(",")) {
    s = s.replace(",", ".")
  }
  // Allow plain "1250.5"
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return n
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—"
  return pct.format(ratio)
}

export function formatCount(n: number, width = 2): string {
  return String(Math.max(0, Math.floor(n))).padStart(width, "0")
}

export function sum(values: number[]): number {
  let t = 0
  for (const v of values) t += v
  return t
}

/** Euro rounded to whole units, e.g. "8.400 €" (for compact meta lines). */
export function formatEuroWhole(value: number): string {
  const n = Math.round(value)
  const grouped = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return `${n < 0 ? "−" : ""}${grouped} €`
}
