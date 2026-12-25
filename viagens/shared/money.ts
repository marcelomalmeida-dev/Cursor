/** pt-PT currency with thousands grouping ("1.234,50 €"). */
export function formatEuro(value: number): string {
  const sign = value < 0 ? "−" : ""
  const [intPart, frac] = Math.abs(value).toFixed(2).split(".")
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return `${sign}${grouped},${frac} €`
}

export function formatEuroOrDash(value: number | null): string {
  return value === null ? "—" : formatEuro(value)
}
