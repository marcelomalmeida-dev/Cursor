import { useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  ACTION_ORDER,
  PHASE_ORDER,
  buildTrace,
  groupBuilds,
  impactLine,
  sortWorkCards,
  stageMeter,
  traceChain,
  visibleCards,
  type TraceCard,
  type TraceEdge,
} from "./trace"
import type { SystemRows } from "./metrics"

type Props = {
  rows: SystemRows
  buildId: string | null
  onBuild: (id: string) => void
  onOpen: (pageId: string) => void
}

type Box = { x: number; y: number; w: number; h: number }
type Wire = { id: string; d: string; edge: TraceEdge }

export function TraceView({ rows, buildId, onBuild, onOpen }: Props) {
  const [query, setQuery] = useState("")
  const [hover, setHover] = useState<string | null>(null)
  const [dot, setDot] = useState<string | null>(null)
  const [tip, setTip] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const chartRef = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<Wire[]>([])

  const trace = useMemo(() => (buildId ? buildTrace(buildId, rows) : null), [buildId, rows])
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const builds = needle
      ? rows.builds.filter((build) => build.title.toLowerCase().includes(needle))
      : rows.builds
    return groupBuilds(builds)
  }, [rows.builds, query])

  const focus = hover ?? dot
  const chain = useMemo(
    () => (focus && trace ? traceChain(focus, trace.edges) : null),
    [focus, trace],
  )

  useLayoutEffect(() => {
    const chart = chartRef.current
    if (!chart || !trace) return
    const measure = () => {
      const origin = chart.getBoundingClientRect()
      const boxes = new Map<string, Box>()
      for (const card of trace.stages.flatMap((stage) => stage.cards)) {
        const el = chart.querySelector<HTMLElement>(`[data-card="${card.id}"]`)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        boxes.set(card.id, {
          x: rect.left - origin.left,
          y: rect.top - origin.top,
          w: rect.width,
          h: rect.height,
        })
      }
      const next: Wire[] = []
      for (const edge of trace.edges) {
        const from = boxes.get(edge.from)
        const to = boxes.get(edge.to)
        if (!from || !to) continue
        next.push({ id: edge.id, d: route(from, to, edge.dashed), edge })
      }
      setWires(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(chart)
    return () => observer.disconnect()
  }, [trace, expanded, chain])

  if (!trace || !trace.build) {
    return <p className="muted">No build to trace yet.</p>
  }

  const build = trace.build

  return (
    <div className="trace">
      <aside className="rail" aria-label="Builds">
        <label className="rail-search">
          <span className="sr">Search builds</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search builds"
          />
        </label>
        <label className="rail-select">
          <span className="sr">Build</span>
          <select value={build.id} onChange={(event) => onBuild(event.target.value)}>
            {rows.builds.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <div className="rail-list">
          {groups.map((group) => (
            <section key={group.stage}>
              <p className="stage-label">{group.stage}</p>
              {group.builds.map((item) => {
                const meter = stageMeter(item.stage)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`rail-row${item.id === build.id ? " on" : ""}`}
                    onClick={() => onBuild(item.id)}
                  >
                    <span className={`led led-${item.stage === "Live / Shipped" ? "pass" : "active"}`} />
                    <span className="rail-name">{item.title}</span>
                    <span className={`meter meter-${meter.tone}`} aria-hidden="true">
                      {[0, 1, 2, 3].map((index) => (
                        <i key={index} className={index < meter.filled ? "on" : ""} />
                      ))}
                    </span>
                  </button>
                )
              })}
            </section>
          ))}
        </div>
      </aside>

      <div className="trace-main">
        <p className="impact">{impactLine(trace.impact)}</p>
        {build.description && <p className="build-desc">{build.description}</p>}
        {build.nextMilestone && <p className="build-next">Next milestone: {build.nextMilestone}</p>}

        <div className="chart" ref={chartRef}>
          <svg className="wires" aria-hidden="true">
            <defs>
              <marker id="trace-arrow" viewBox="0 0 6 7" refX="6" refY="3.5" markerWidth="6" markerHeight="7" orient="auto">
                <path d="M0 0 L6 3.5 L0 7 Z" />
              </marker>
            </defs>
            {wires.map((wire) => {
              const lit = !chain || (chain.has(wire.edge.from) && chain.has(wire.edge.to))
              return (
                <path
                  key={wire.id}
                  d={wire.d}
                  className={`wire tone-${wire.edge.tone}${lit ? "" : " is-faded"}${chain && lit ? " is-chain" : ""}`}
                  strokeDasharray={wire.edge.dashed ? "3 3" : undefined}
                  markerEnd={wire.edge.dashed ? undefined : "url(#trace-arrow)"}
                />
              )
            })}
          </svg>

          <div className="trace-cols">
            {trace.stages.map((stage) => {
              const windowed = visibleCards(stage.cards, Boolean(expanded[stage.id]))
              return (
                <section key={stage.id} className="trace-col">
                  <p className="stage-label">{stage.label}</p>
                  {stage.cards.length === 0 ? (
                    <p className="muted">{stage.empty}</p>
                  ) : stage.id === "work" ? (
                    <WorkLanes
                      cards={windowed.cards}
                      chain={chain}
                      focus={focus}
                      onHover={setHover}
                      onOpen={onOpen}
                    />
                  ) : (
                    <CardStack
                      cards={windowed.cards}
                      order={stage.id === "plan" ? PHASE_ORDER : null}
                      chain={chain}
                      onHover={setHover}
                      onOpen={onOpen}
                    />
                  )}
                  {windowed.hidden > 0 && (
                    <button
                      type="button"
                      className="more"
                      onClick={() => setExpanded((current) => ({ ...current, [stage.id]: true }))}
                    >
                      +{windowed.hidden} more
                    </button>
                  )}
                </section>
              )
            })}
          </div>
        </div>

        <Timeline
          points={trace.timeline}
          tip={tip}
          onHover={(cardId, label) => {
            setDot(cardId)
            setTip(label)
          }}
        />

        <section className="shared">
          <p className="stage-label">Shared with other builds</p>
          {trace.shared.length === 0 ? (
            <p className="muted">Nothing shared with another build.</p>
          ) : (
            <ul>
              {trace.shared.map((item) => (
                <li key={item.buildId}>
                  <button type="button" onClick={() => onBuild(item.buildId)}>
                    {item.title}
                  </button>
                  <span>{item.shares.join(", ")}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function WorkLanes({
  cards,
  chain,
  focus,
  onHover,
  onOpen,
}: {
  cards: TraceCard[]
  chain: Set<string> | null
  focus: string | null
  onHover: (id: string | null) => void
  onOpen: (pageId: string) => void
}) {
  const lanes = [...new Set(cards.map((card) => card.lane ?? "No agent"))]
  return (
    <div className="lanes">
      {lanes.map((lane) => {
        const laneCards = sortWorkCards(cards.filter((card) => (card.lane ?? "No agent") === lane))
        if (laneCards.length === 0) return null
        return (
          <div key={lane} className="lane">
            <p className="lane-label">{lane}</p>
            <div className="lane-cards">
              {groupBy(laneCards, ACTION_ORDER).map((group) => (
                <div key={group.label} className="action-group">
                  <p className="group-label">{group.label}</p>
                  {group.cards.map((card) => (
                    <TraceCardButton
                      key={card.id}
                      card={card}
                      faded={Boolean(chain && !chain.has(card.id))}
                      lit={focus === card.id || Boolean(chain?.has(card.id) && focus)}
                      onHover={onHover}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function CardStack({
  cards,
  order,
  chain,
  onHover,
  onOpen,
}: {
  cards: TraceCard[]
  order: readonly string[] | null
  chain: Set<string> | null
  onHover: (id: string | null) => void
  onOpen: (pageId: string) => void
}) {
  const groups = order ? groupBy(cards, order) : [{ label: "", cards }]
  return (
    <div className="stack">
      {groups.map((group) => (
        <div key={group.label || "all"}>
          {group.label && <p className="group-label">{group.label}</p>}
          {group.cards.map((card) => (
            <TraceCardButton
              key={card.id}
              card={card}
              faded={Boolean(chain && !chain.has(card.id))}
              lit={Boolean(chain?.has(card.id))}
              onHover={onHover}
              onOpen={onOpen}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function TraceCardButton({
  card,
  faded,
  lit,
  onHover,
  onOpen,
}: {
  card: TraceCard
  faded: boolean
  lit: boolean
  onHover: (id: string | null) => void
  onOpen: (pageId: string) => void
}) {
  return (
    <button
      type="button"
      className={`tcard${card.kind === "log" ? " is-log" : ""}${faded ? " is-faded" : ""}${lit ? " is-lit" : ""}`}
      data-card={card.id}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(card.id)}
      onBlur={() => onHover(null)}
      onClick={() => onOpen(card.pageId)}
    >
      <span className="node-top">
        <span className={`led led-${card.led}`} />
        <span className="node-name">{card.title}</span>
      </span>
      {card.meta && <span className="card-meta">{card.meta}</span>}
    </button>
  )
}

function Timeline({
  points,
  tip,
  onHover,
}: {
  points: Array<{ id: string; cardId: string; date: string; agent: string; title: string }>
  tip: string | null
  onHover: (cardId: string | null, label: string | null) => void
}) {
  const agents = [...new Set(points.map((point) => point.agent))]
  const dates = points.map((point) => point.date).slice().sort()
  const start = dates[0]
  const end = dates[dates.length - 1]
  const span = start && end ? Math.max(1, dayMs(end) - dayMs(start)) : 1
  return (
    <div className="timeline" aria-label="Timeline">
      <div className="timeline-axis">
        <span>{start ?? ""}</span>
        <span>{end ?? ""}</span>
      </div>
      {tip && <p className="timeline-tip">{tip}</p>}
      {agents.map((agent) => (
        <div key={agent} className="timeline-row">
          <span className="timeline-agent">{agent}</span>
          <span className="timeline-track">
            {points
              .filter((point) => point.agent === agent)
              .map((point) => {
                const left = start ? ((dayMs(point.date) - dayMs(start)) / span) * 100 : 0
                return (
                  <button
                    key={point.id}
                    type="button"
                    className="dot"
                    style={{ left: `${left}%` }}
                    aria-label={`${point.date} · ${point.title}`}
                    onMouseEnter={() => onHover(point.cardId, `${point.date} · ${point.title}`)}
                    onMouseLeave={() => onHover(null, null)}
                    onFocus={() => onHover(point.cardId, `${point.date} · ${point.title}`)}
                    onBlur={() => onHover(null, null)}
                  />
                )
              })}
          </span>
        </div>
      ))}
    </div>
  )
}

function groupBy(cards: TraceCard[], order: readonly string[]) {
  const labels = [...order, ...cards.map((card) => card.group ?? "Other")]
  const seen = new Set<string>()
  const groups: Array<{ label: string; cards: TraceCard[] }> = []
  for (const label of labels) {
    if (seen.has(label)) continue
    seen.add(label)
    const grouped = cards.filter((card) => (card.group ?? "Other") === label)
    if (grouped.length) groups.push({ label, cards: grouped })
  }
  return groups
}

function dayMs(day: string): number {
  return Date.parse(`${day}T00:00:00Z`)
}

function route(from: Box, to: Box, dashed: boolean): string {
  const goingRight = from.x <= to.x
  const x1 = goingRight ? from.x + from.w : from.x
  const y1 = from.y + from.h / 2
  const x2 = goingRight ? to.x : to.x + to.w
  const y2 = to.y + to.h / 2
  if (dashed) {
    const x = from.x + 16
    return rounded([
      { x, y: from.y },
      { x, y: to.y + to.h },
    ])
  }
  const mid = (x1 + x2) / 2
  return rounded([
    { x: x1, y: y1 },
    { x: mid, y: y1 },
    { x: mid, y: y2 },
    { x: x2, y: y2 },
  ])
}

function rounded(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return ""
  const radius = 6
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]
    const inLen = Math.hypot(curr.x - prev.x, curr.y - prev.y)
    const outLen = Math.hypot(next.x - curr.x, next.y - curr.y)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const inX = curr.x - Math.sign(curr.x - prev.x) * r
    const inY = curr.y - Math.sign(curr.y - prev.y) * r
    const outX = curr.x + Math.sign(next.x - curr.x) * r
    const outY = curr.y + Math.sign(next.y - curr.y) * r
    d += ` L ${inX} ${inY} Q ${curr.x} ${curr.y} ${outX} ${outY}`
  }
  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}
