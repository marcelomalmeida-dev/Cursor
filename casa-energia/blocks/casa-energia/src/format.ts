const n1 = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const n0 = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 })
const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" })

export const kwh = (v: number) => `${v < 10 ? n1.format(v) : n0.format(v)} kWh`
export const euro = (v: number) => eur.format(v)
export const watts = (v: number) => (v >= 1000 ? `${n1.format(v / 1000)} kW` : `${n0.format(v)} W`)
export const pct = (v: number) => `${v > 0 ? "+" : ""}${n0.format(Math.round(v * 100))}%`
export const data = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })
