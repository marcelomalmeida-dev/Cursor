import { useState, type ReactNode } from "react"
import type { Alert } from "../extrasCalc"
import { crisp, formatAxisCompact, niceScale, roundedTopBar } from "../chartScale"
import { formatEuroWhole } from "../format"
import { MONTHS_PT_SHORT } from "../period"
import { useChartSize } from "../useChartSize"

export type ViewId = "resumo" | "investimentos" | "contas" | "subscricoes"

export const VIEWS: { id: ViewId; label: string }[] = [
  { id: "resumo", label: "Resumo" },
  { id: "investimentos", label: "Investimentos" },
  { id: "contas", label: "Contas" },
  { id: "subscricoes", label: "Subscrições" },
]

export function SectionHead({
  index,
  title,
  note,
  aside,
}: {
  index: string
  title: string
  note?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="bsec-head">
      <div className="sec-index">
        <span className="sec-bar" aria-hidden />
        <span>{index}</span>
      </div>
      <div className="bsec-head-main">
        <h2>{title}</h2>
        {note ? <p className="bsec-note">{note}</p> : null}
      </div>
      {aside}
    </header>
  )
}

/** Flat stat tile, same frame as the site's .ledger-card. */
export function Kpi({
  label,
  value,
  tone,
  meta,
}: {
  label: string
  value: string
  tone?: "good" | "bad" | null
  meta?: ReactNode
}) {
  return (
    <div className="ledger-card kpi-card">
      <span className="kpi-label">{label}</span>
      <span className={`kpi-value mono${tone ? ` ${tone}-text` : ""}`}>{value}</span>
      {meta ? <span className="kpi-meta">{meta}</span> : null}
    </div>
  )
}

export function LoadState({
  status,
  empty,
  what,
}: {
  status: "loading" | "ready" | "error"
  empty?: boolean
  what: string
}) {
  if (status === "loading") return <p className="tab-state muted">A carregar {what}…</p>
  if (status === "error")
    return (
      <p className="tab-state bad-text">
        Não consegui ler {what}. Confirma que a base está ligada nas definições do bloco.
      </p>
    )
  if (empty) return <p className="tab-state muted">Sem registos de {what}.</p>
  return null
}

export function monthShort(key: string, withYear = false): string {
  const [y, m] = key.split("-").map(Number)
  const base = MONTHS_PT_SHORT[m - 1]
  return withYear ? `${base} ${String(y).slice(2)}` : base
}

/**
 * Monthly columns: neutral data bars, the last (current) bar in ink, an
 * optional dashed goal line per month. Values ≥ 0 only.
 */
export function MonthBars({
  keys,
  values,
  goals,
  label,
  highlightLast = true,
  height = 168,
  tone,
}: {
  tone?: "good"
  keys: string[]
  values: number[]
  goals?: (number | null)[]
  label: string
  highlightLast?: boolean
  height?: number
}) {
  const { ref, width } = useChartSize<HTMLDivElement>()
  const padL = 44
  const padB = 22
  const padT = 10
  const innerW = Math.max(0, width - padL - 4)
  const innerH = height - padB - padT
  const maxV = Math.max(1, ...values, ...(goals ?? []).map((g) => g ?? 0))
  const scale = niceScale(0, maxV, 4)
  const y = (v: number) => padT + innerH - (v / scale.max) * innerH
  const slot = keys.length ? innerW / keys.length : 0
  const barW = Math.max(4, Math.min(28, slot * 0.56))
  const multiYear = keys.length > 0 && keys[0].slice(0, 4) !== keys[keys.length - 1].slice(0, 4)
  return (
    <div ref={ref} className="chart month-bars">
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={label}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line
                className={t === 0 ? "chart-zero" : "chart-grid"}
                x1={padL}
                x2={width}
                y1={crisp(y(t))}
                y2={crisp(y(t))}
              />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end">
                {formatAxisCompact(t)}
              </text>
            </g>
          ))}
          {keys.map((k, i) => {
            const v = values[i] ?? 0
            const x = padL + slot * i + (slot - barW) / 2
            const h = Math.max(0, y(0) - y(v))
            const last = highlightLast && i === keys.length - 1
            const goal = goals?.[i]
            return (
              <g key={k}>
                <title>{`${monthShort(k, true)}: ${Math.round(v).toLocaleString("pt-PT")} €`}</title>
                <path
                  className={tone ? `mbar mbar-${tone}` : last ? "mbar mbar-now" : "mbar"}
                  d={roundedTopBar(x, y(v), barW, h, 2)}
                />
                {goal != null && goal > 0 ? (
                  <line
                    className="mbar-goal"
                    x1={x - 3}
                    x2={x + barW + 3}
                    y1={crisp(y(goal))}
                    y2={crisp(y(goal))}
                  />
                ) : null}
                {slot >= 26 || i % 2 === keys.length % 2 ? (
                  <text x={x + barW / 2} y={height - 6} textAnchor="middle" className={last ? "lbl-now" : undefined}>
                    {monthShort(k, multiYear && (i === 0 || k.endsWith("-01")))}
                  </text>
                ) : null}
              </g>
            )
          })}
        </svg>
      ) : null}
    </div>
  )
}

/** Thin share bar (part of a whole), neutral by default. */
export function ShareBar({ ratio, tone }: { ratio: number; tone?: "good" | "bad" }) {
  const w = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) * 100 : 0
  return (
    <span className="share-track" aria-hidden>
      <span className={`share-fill${tone ? ` ${tone}` : ""}`} style={{ width: `${w}%` }} />
    </span>
  )
}

export function signedEuro(n: number, fmt: (v: number) => string): string {
  if (!Number.isFinite(n)) return "—"
  return n > 0 ? `+${fmt(n)}` : fmt(n)
}

export function toneOf(n: number | null | undefined): "good" | "bad" | null {
  if (n == null || !Number.isFinite(n) || Math.abs(n) < 0.005) return null
  return n > 0 ? "good" : "bad"
}

export function dateShort(ymd: string | null): string {
  if (!ymd) return "—"
  const [, m, d] = ymd.split("-").map(Number)
  return `${d} ${MONTHS_PT_SHORT[m - 1]}`
}

/** Colour chip for an identity slot (0 = neutral data gray). */
export function Swatch({ slot }: { slot: number }) {
  return <span className={`swatch id-${slot}`} aria-hidden />
}

export function Legend({ items }: { items: { name: string; slot: number }[] }) {
  return (
    <div className="chart-legend">
      {items.map((i) => (
        <span key={i.name} className="leg-item">
          <Swatch slot={i.slot} />
          {i.name}
        </span>
      ))}
    </div>
  )
}

/** "A controlar": only exceptions; renders nothing when all is fine. */
export function AlertStrip({ alerts }: { alerts: Alert[] }) {
  if (!alerts.length) return null
  return (
    <section className="alert-strip" aria-label="A controlar">
      <p className="alert-kicker mono">A controlar</p>
      <ul>
        {alerts.map((a, i) => (
          <li key={i} className={a.tone === "bad" ? "is-bad" : undefined}>
            <span className="alert-dot" aria-hidden />
            {a.text}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Comparison line under a KPI: "+901 € vs set", toned by sign. */
export function Delta({
  value,
  vs,
  fmt,
  invert = false,
}: {
  value: number | null
  vs: string
  fmt: (n: number) => string
  /** true when a rise is bad (e.g. spending) */
  invert?: boolean
}) {
  if (value == null || !Number.isFinite(value)) return <span>sem dados de {vs}</span>
  const t = toneOf(invert ? -value : value)
  return (
    <span>
      <span className={t ? `${t}-text` : undefined}>{signedEuro(value, fmt)}</span> vs {vs}
    </span>
  )
}

export type Stack = { key: string; parts: { name: string; slot: number; value: number }[] }

/**
 * Stacked monthly columns in identity colours, 2px surface gap between
 * segments, per-bar hover tooltip with every part.
 */
export function StackedMonthBars({ stacks, label, height = 190 }: { stacks: Stack[]; label: string; height?: number }) {
  const { ref, width } = useChartSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const padL = 44
  const padB = 22
  const padT = 10
  const innerW = Math.max(0, width - padL - 4)
  const innerH = height - padB - padT
  const totals = stacks.map((s) => s.parts.reduce((t, p) => t + Math.max(0, p.value), 0))
  const scale = niceScale(0, Math.max(1, ...totals), 4)
  const y = (v: number) => padT + innerH - (v / scale.max) * innerH
  const slotW = stacks.length ? innerW / stacks.length : 0
  const barW = Math.max(6, Math.min(30, slotW * 0.6))
  const multiYear = stacks.length > 0 && stacks[0].key.slice(0, 4) !== stacks[stacks.length - 1].key.slice(0, 4)
  const h = hover != null ? stacks[hover] : null
  return (
    <div ref={ref} className="chart month-bars" onMouseLeave={() => setHover(null)}>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={label}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? "chart-zero" : "chart-grid"} x1={padL} x2={width} y1={crisp(y(t))} y2={crisp(y(t))} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end">
                {formatAxisCompact(t)}
              </text>
            </g>
          ))}
          {stacks.map((s, i) => {
            const x = padL + slotW * i + (slotW - barW) / 2
            let acc = 0
            const visible = s.parts.filter((p) => p.value > 0)
            return (
              <g key={s.key} onMouseEnter={() => setHover(i)}>
                <rect className="hit" x={padL + slotW * i} y={padT} width={slotW} height={innerH} fill="transparent" />
                {visible.map((p, j) => {
                  const y0 = y(acc)
                  acc += p.value
                  const y1 = y(acc)
                  const top = j === visible.length - 1
                  const gap = j > 0 ? 2 : 0
                  const hh = Math.max(0, y0 - y1 - gap)
                  return top ? (
                    <path key={p.name} className={`seg id-${p.slot}`} d={roundedTopBar(x, y1, barW, hh, 3)} />
                  ) : (
                    <rect key={p.name} className={`seg id-${p.slot}`} x={x} y={y1} width={barW} height={hh} />
                  )
                })}
                {slotW >= 26 || i % 2 === stacks.length % 2 ? (
                  <text x={x + barW / 2} y={height - 6} textAnchor="middle" className={i === stacks.length - 1 ? "lbl-now" : undefined}>
                    {monthShort(s.key, multiYear && (i === 0 || s.key.endsWith("-01")))}
                  </text>
                ) : null}
              </g>
            )
          })}
        </svg>
      ) : null}
      {h && hover != null ? (
        <div
          className="chart-tip"
          style={{ left: Math.min(Math.max(padL + slotW * hover + slotW / 2, 110), width - 110) }}
        >
          <p className="chart-tip-head mono">
            {monthShort(h.key, true)} · {formatEuroWhole(totals[hover])}
          </p>
          {h.parts
            .filter((p) => p.value > 0)
            .slice()
            .reverse()
            .map((p) => (
              <p key={p.name} className="chart-tip-row">
                <Swatch slot={p.slot} />
                <span>{p.name}</span>
                <span className="mono">{formatEuroWhole(p.value)}</span>
              </p>
            ))}
        </div>
      ) : null}
    </div>
  )
}
