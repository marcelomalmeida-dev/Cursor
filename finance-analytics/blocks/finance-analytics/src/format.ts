const eur = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
})

const pct = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 1,
})

export function formatEuro(value: number): string {
  return eur.format(value)
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—"
  return pct.format(ratio)
}

export function sum(values: number[]): number {
  let t = 0
  for (const v of values) t += v
  return t
}
