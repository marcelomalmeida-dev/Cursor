/** Pure helpers shared by every chart: nice Y scale, compact pt-PT axis labels, crisp pixel coords. */

export type NiceScale = { ticks: number[]; min: number; max: number }

/** Pick a step so the axis has ~`target` intervals and ends on the first tick at or above `max`. */
export function niceScale(min: number, max: number, target = 4): NiceScale {
  const lo = Math.min(0, min)
  const hi = Math.max(lo + 1, max)
  const span = hi - lo
  const raw = span / target
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step =
    [1, 2, 2.5, 5, 10].map((n) => n * pow).find((s) => span / s <= target + 0.5) ??
    pow * 10
  const start = Math.floor(lo / step) * step
  const end = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = start; v <= end + step / 2; v += step) {
    ticks.push(Math.round(v * 1e6) / 1e6)
  }
  return { ticks, min: start, max: end }
}

const oneDecimal = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 })

/** Short axis label: 0, 500, 2 mil, 2,5 mil, 1,2 M. */
export function formatAxisCompact(n: number): string {
  if (n === 0) return "0"
  const sign = n < 0 ? "−" : ""
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `${sign}${oneDecimal.format(abs / 1_000_000)} M`
  if (abs >= 1000) return `${sign}${oneDecimal.format(abs / 1000)} mil`
  return `${sign}${Math.round(abs)}`
}

/** Snap a coordinate to the pixel grid so 1px strokes render sharp. */
export function crisp(v: number): number {
  return Math.round(v) + 0.5
}

/** SVG path for a bar with rounded top corners only (base stays square on the zero line). */
export function roundedTopBar(
  x: number,
  y: number,
  w: number,
  h: number,
  r = 2,
): string {
  if (h <= 0 || w <= 0) return ""
  const rr = Math.min(r, w / 2, h)
  return [
    `M${x} ${y + h}`,
    `V${y + rr}`,
    `Q${x} ${y} ${x + rr} ${y}`,
    `H${x + w - rr}`,
    `Q${x + w} ${y} ${x + w} ${y + rr}`,
    `V${y + h}`,
    "Z",
  ].join(" ")
}

export type Pt = { x: number; y: number }

/**
 * Polygons for the area where series `a` sits above series `b` (in value terms),
 * with exact interpolated crossings so the fill has no steps.
 * `xs`, `a`, `b` share indices; `yAt` maps values to pixels.
 */
export function areaAbove(
  xs: number[],
  a: number[],
  b: number[],
  yAt: (v: number) => number,
): string {
  const n = Math.min(xs.length, a.length, b.length)
  const polys: string[] = []
  let upper: Pt[] = []
  let lower: Pt[] = []
  const flush = () => {
    if (upper.length >= 2) {
      const pts = [...upper, ...lower.reverse()]
      polys.push(
        pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z",
      )
    }
    upper = []
    lower = []
  }
  for (let i = 0; i < n; i++) {
    const d = a[i] - b[i]
    if (i > 0) {
      const dPrev = a[i - 1] - b[i - 1]
      if ((dPrev > 0) !== (d > 0) && dPrev !== d) {
        const t = dPrev / (dPrev - d)
        const x = xs[i - 1] + (xs[i] - xs[i - 1]) * t
        const v = b[i - 1] + (b[i] - b[i - 1]) * t
        const p = { x, y: yAt(v) }
        upper.push(p)
        lower.push(p)
        if (!(d > 0)) flush()
      }
    }
    if (d > 0) {
      upper.push({ x: xs[i], y: yAt(a[i]) })
      lower.push({ x: xs[i], y: yAt(b[i]) })
    }
  }
  flush()
  return polys.join(" ")
}
