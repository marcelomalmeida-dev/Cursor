import type { Lang } from "./i18n"

let lang: Lang = "pt"

export function setFormatLang(next: Lang) {
  lang = next
}

const locale = () => (lang === "en" ? "en-GB" : "pt-PT")

export const kwh = (v: number) => {
  const n = v < 10
    ? new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 })
    : new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 })
  return `${n.format(v)} kWh`
}
export const euro = (v: number) => new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR" }).format(v)
export const watts = (v: number) => {
  const n1 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const n0 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 })
  return v >= 1000 ? `${n1.format(v / 1000)} kW` : `${n0.format(v)} W`
}
export const pct = (v: number) => {
  const n0 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 })
  return `${v > 0 ? "+" : ""}${n0.format(Math.round(v * 100))}%`
}
export const parte = (v: number) => `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(Math.round(v * 100))}%`
export const data = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" })
export const tarifaFmt = (v: number) => new Intl.NumberFormat(locale(), { minimumFractionDigits: 4 }).format(v)
