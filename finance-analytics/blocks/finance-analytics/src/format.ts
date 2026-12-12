const pct = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 1,
})

/** pt-PT currency with forced thousands grouping ("5.567,45 €"). */
export function formatEuro(value: number): string {
  const sign = value < 0 ? "−" : ""
  const [intPart, frac] = Math.abs(value).toFixed(2).split(".")
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return `${sign}${grouped},${frac} €`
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
