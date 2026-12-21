import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  COLUMNS,
  NODE_BY_ID,
  edgesForView,
  nodesForView,
  type GraphEdge,
  type NodeId,
} from "./graph"
import {
  agentWriteCounts,
  allCertified,
  buildsLive,
  certificationSplit,
  deploySummary,
  formatTotal,
  lastLogDate,
  ledState,
  marceloCertifications,
  roadmapCounts,
  stageMeterFilled,
  touchedCount,
  writeTotal,
  type ActivityWindow,
  type LedState,
  type SystemRows,
} from "./metrics"
import type { SystemData } from "./useSystemData"

export type MapView = "flow" | "relations"

type Props = {
  data: SystemData
  rows: SystemRows
  view: MapView
  activityWindow: ActivityWindow
  today: string
  selected: NodeId | null
  onSelect: (id: NodeId | null) => void
  onOpenBuild: () => void
}

type Point = { x: number; y: number }
type Box = { x: number; y: number; w: number; h: number }

type Wire = {
  id: string
  d: string
  kind: GraphEdge["kind"]
  dashed: boolean
  directed: boolean
  weight: number
  pulse: boolean
  from: NodeId
  to: NodeId
}

export function MapView({
  data,
  rows,
  view,
  activityWindow,
  today,
  selected,
  onSelect,
  onOpenBuild,
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<Wire[]>([])
  const [hover, setHover] = useState<NodeId | null>(null)
  const [narrow, setNarrow] = useState(false)
  const focus = hover ?? selected

  const writes = useMemo(() => agentWriteCounts(rows, activityWindow, today), [rows, activityWindow, today])
  const writes7 = useMemo(() => agentWriteCounts(rows, "7", today), [rows, today])
  const certified = useMemo(() => marceloCertifications(rows, activityWindow, today), [rows, activityWindow, today])
  const certified7 = useMemo(() => marceloCertifications(rows, "7", today), [rows, today])
  const deploy = useMemo(() => deploySummary(rows.builds), [rows.builds])

  const nodes = useMemo(() => {
    const visible = nodesForView(view)
    return visible.filter((node) => {
      if (node.id === "host-mmalmeida") return deploy.hosts["mmalmeida.dev"] > 0
      if (node.id === "host-vercel") return deploy.hosts["vercel.app"] > 0
      if (node.id === "host-notion") return deploy.hosts.notion > 0
      if (node.id === "host-releases") return deploy.hosts["github-releases"] > 0
      if (node.id === "host-other") return deploy.hosts.other > 0
      if (node.id === "github") return deploy.repos > 0 || view === "relations"
      return true
    })
  }, [view, deploy])

  const edges = useMemo(() => {
    const ids = new Set(nodes.map((node) => node.id))
    return edgesForView(view).filter((edge) => ids.has(edge.from) && ids.has(edge.to))
  }, [view, nodes])

  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return

    const measure = () => {
      const boardBox = board.getBoundingClientRect()
      setNarrow(boardBox.width < 720)
      const boxes = new Map<NodeId, Box>()
      for (const node of nodes) {
        const el = board.querySelector<HTMLElement>(`[data-node="${node.id}"]`)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        boxes.set(node.id, {
          x: rect.left - boardBox.left,
          y: rect.top - boardBox.top,
          w: rect.width,
          h: rect.height,
        })
      }
      const columnBoxes = new Map<number, Box>()
      COLUMNS.forEach((column, index) => {
        const el = board.querySelector<HTMLElement>(`[data-col="${column.id}"]`)
        if (!el) return
        const rect = el.getBoundingClientRect()
        columnBoxes.set(index, {
          x: rect.left - boardBox.left,
          y: rect.top - boardBox.top,
          w: rect.width,
          h: rect.height,
        })
      })
      const next: Wire[] = []
      let lane = 0
      for (const edge of edges) {
        const from = boxes.get(edge.from)
        const to = boxes.get(edge.to)
        if (!from || !to) continue
        const weight = edgeWeight(edge, writes, certified, deploy)
        if ((edge.kind === "write" || edge.kind === "certify") && weight === 0) continue
        const stacked = boardBox.width < 720
        const fromCol = columnIndex(edge.from)
        const toCol = columnIndex(edge.to)
        const span = Math.abs(toCol - fromCol)
        const channelY = span > 1 ? laneBelow(fromCol, toCol, columnBoxes, boxes, lane++) : 0
        const fan = agentFan(edge.from, edge.to)
        const d = route(
          from,
          to,
          stacked,
          edge.from === edge.to ? "self" : edge.kind === "loop" ? "loop" : "none",
          fromCol,
          toCol,
          channelY,
          columnBoxes,
          fan,
        )
        next.push({
          id: edge.id,
          d,
          kind: edge.kind,
          dashed: Boolean(edge.dashed),
          directed: edge.directed,
          weight,
          pulse:
            edge.kind === "write" || edge.kind === "certify"
              ? edgeWeight(edge, writes7, certified7, deploy) > 0
              : false,
          from: edge.from,
          to: edge.to,
        })
      }
      setWires(next)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    return () => observer.disconnect()
  }, [nodes, edges, writes, certified, writes7, certified7, deploy, view])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onSelect(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onSelect])

  return (
    <div className={`map${narrow ? " is-narrow" : ""}`} ref={boardRef}>
      <svg className="wires" aria-hidden="true">
        <defs>
          <marker id="arrow" viewBox="0 0 6 7" refX="6" refY="3.5" markerWidth="6" markerHeight="7" orient="auto">
            <path d="M0 0 L6 3.5 L0 7 Z" />
          </marker>
          <marker id="arrow-focus" viewBox="0 0 6 7" refX="6" refY="3.5" markerWidth="6" markerHeight="7" orient="auto">
            <path d="M0 0 L6 3.5 L0 7 Z" />
          </marker>
        </defs>
        {wires.map((wire) => {
          const agentWire = wire.kind === "read" || wire.kind === "write" || wire.kind === "certify"
          if (agentWire && !focus) return null
          const lit = !focus || wire.from === focus || wire.to === focus
          if (agentWire && !lit) return null
          const chosen = selected !== null && (wire.from === selected || wire.to === selected)
          return (
            <g key={wire.id} className={lit ? "wire-on" : "wire-off"}>
              <path
                d={wire.d}
                className={`wire kind-${wire.kind}${chosen ? " is-selected" : ""}`}
                strokeDasharray={wire.dashed ? "3 3" : undefined}
                strokeWidth={wire.kind === "write" ? 1.4 + Math.min(wire.weight, 6) * 0.25 : 2.2}
                markerEnd={wire.directed ? (chosen ? "url(#arrow-focus)" : "url(#arrow)") : undefined}
              />
              {wire.pulse && (
                <circle className="pulse" r="1.3">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path={wire.d} />
                </circle>
              )}
            </g>
          )
        })}
        {!focus &&
          COLUMNS.slice(0, -1).map((column, index) => {
            const board = boardRef.current
            if (!board) return null
            const fromEl = board.querySelector<HTMLElement>(`[data-col="${column.id}"]`)
            const toEl = board.querySelector<HTMLElement>(`[data-col="${COLUMNS[index + 1].id}"]`)
            if (!fromEl || !toEl) return null
            const origin = board.getBoundingClientRect()
            const a = fromEl.getBoundingClientRect()
            const b = toEl.getBoundingClientRect()
            const y = Math.min(a.top, b.top) - origin.top + 8
            const x1 = a.right - origin.left
            const x2 = b.left - origin.left
            return (
              <path
                key={`col-${column.id}`}
                className="wire"
                d={`M ${x1} ${y} L ${x2} ${y}`}
                markerEnd="url(#arrow)"
              />
            )
          })}
        {junctions(wires.filter((wire) => {
          const agentWire = wire.kind === "read" || wire.kind === "write" || wire.kind === "certify"
          if (agentWire && !focus) return false
          if (agentWire && focus && wire.from !== focus && wire.to !== focus) return false
          return true
        })).map((point, index) => (
          <rect
            key={`j-${index}`}
            className="junction"
            x={point.x - 6.5}
            y={point.y - 6.5}
            width="13"
            height="13"
            rx="1.5"
          />
        ))}
      </svg>

      <div className="columns">
        {COLUMNS.map((column) => {
          const columnNodes = nodes.filter((node) => node.column === column.id)
          if (columnNodes.length === 0) return null
          return (
          <section key={column.id} className="column" data-col={column.id}>
            <p className="stage-label">{column.kicker}</p>
            {columnNodes
              .map((node) => (
                <NodeCard
                  key={node.id}
                  id={node.id}
                  label={node.label}
                  dimmed={node.dimmed}
                  data={data}
                  rows={rows}
                  activityWindow={activityWindow}
                  today={today}
                  writes={writes}
                  deploy={deploy}
                  selected={selected === node.id}
                  faded={Boolean(focus && focus !== node.id && !edges.some((edge) => (edge.from === focus && edge.to === node.id) || (edge.to === focus && edge.from === node.id)))}
                  onSelect={(id) => {
                    if (id === "builds") onOpenBuild()
                    else onSelect(id)
                  }}
                  onHover={setHover}
                />
              ))}
          </section>
          )
        })}
      </div>
    </div>
  )
}

function NodeCard({
  id,
  label,
  dimmed,
  data,
  rows,
  activityWindow,
  today,
  writes,
  deploy,
  selected,
  faded,
  onSelect,
  onHover,
}: {
  id: NodeId
  label: string
  dimmed?: boolean
  data: SystemData
  rows: SystemRows
  activityWindow: ActivityWindow
  today: string
  writes: ReturnType<typeof agentWriteCounts>
  deploy: ReturnType<typeof deploySummary>
  selected: boolean
  faded: boolean
  onSelect: (id: NodeId) => void
  onHover: (id: NodeId | null) => void
}) {
  const face = nodeFace(id, data, rows, activityWindow, today, writes, deploy)
  return (
    <button
      type="button"
      className={`node${selected ? " is-selected" : ""}${faded ? " is-faded" : ""}${dimmed ? " is-dim" : ""}`}
      data-node={id}
      aria-pressed={selected}
      onClick={() => onSelect(id)}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(null)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onSelect(id)
      }}
    >
      <span className="node-top">
        <span className={`led led-${face.led}`} />
        <span className="node-name">{label}</span>
      </span>
      {face.line && <span className="node-line">{face.line}</span>}
      {face.extra}
    </button>
  )
}

function nodeFace(
  id: NodeId,
  data: SystemData,
  rows: SystemRows,
  activityWindow: ActivityWindow,
  today: string,
  writes: ReturnType<typeof agentWriteCounts>,
  deploy: ReturnType<typeof deploySummary>,
): { led: LedState; line: string; extra: ReactNode } {
  if (id === "claude" || id === "gemini" || id === "notion-ai" || id === "chatgpt" || id === "other") {
    const name = id === "notion-ai" ? "Notion AI" : id === "chatgpt" ? "ChatGPT" : id === "claude" ? "Claude" : id === "other" ? "Other" : "Gemini"
    const counts = writes[name] ?? { memories: 0, logs: 0, documents: 0, lessons: 0 }
    const total = counts.memories + counts.logs + counts.documents + counts.lessons
    const windowLabel = activityWindow === "all" ? "all" : `${activityWindow}d`
    return {
      led: total > 0 ? "active" : "off",
      line: `writes ${windowLabel} · ${counts.logs} log · ${counts.documents} doc · ${counts.memories} mem`,
      extra: null,
    }
  }
  if (id === "marcelo") {
    const counts = marceloCertifications(rows, activityWindow, today)
    const total = counts.memories + counts.lessons
    return { led: total > 0 ? "certified" : "off", line: `${total} certified`, extra: null }
  }
  if (id === "soul") return { led: "certified", line: "Operating guide", extra: null }
  if (id === "projects" || id === "tasks") return { led: "off", line: "Outside the pipeline", extra: null }
  if (id === "github") return { led: deploy.repos > 0 ? "active" : "off", line: `${deploy.repos} repos`, extra: null }
  if (id === "host-mmalmeida") return hostFace(deploy.hosts["mmalmeida.dev"])
  if (id === "host-vercel") return hostFace(deploy.hosts["vercel.app"])
  if (id === "host-notion") return hostFace(deploy.hosts.notion)
  if (id === "host-releases") return hostFace(deploy.hosts["github-releases"])
  if (id === "host-other") return hostFace(deploy.hosts.other)
  if (id === "claude-skills" || id === "gemini-skills") {
    return { led: "off", line: "Manual export", extra: null }
  }

  const source = sourceOf(id, data)
  if (!source) return { led: "off", line: "", extra: null }
  if (source.status === "no-signal" && source.rows.length === 0) {
    return { led: "signal", line: "no signal", extra: null }
  }

  const touched = touchedFor(id, rows, activityWindow, today)
  const total = formatTotal(source.total, source.capped)
  const windowLabel = activityWindow === "all" ? "all time" : `${activityWindow}d`
  const line = touched === null ? `${total} rows` : `${total} rows · ${touched} new in ${windowLabel}`
  const signal = source.status === "no-signal"

  if (id === "memories" || id === "skills" || id === "lessons") {
    const certRows =
      id === "memories" ? rows.memories : id === "skills" ? rows.skills : rows.lessons
    const split = certificationSplit(certRows)
    return {
      led: ledState({
        touched: touched ?? 0,
        needsAttention: signal || split.needsReview > 0,
        certified: allCertified(split, certRows.length),
      }),
      line: signal ? `${line} · no signal` : line,
      extra: <CertBar split={split} />,
    }
  }
  if (id === "builds") {
    const live = buildsLive(rows.builds)
    const filled = stageMeterFilled(rows.builds)
    return {
      led: ledState({ touched: touched ?? 0, needsAttention: signal }),
      line: signal ? `${line} · no signal` : line,
      extra: (
        <span className="meter-line">
          <span className="meter" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <i key={index} className={index < filled ? "on" : ""} />
            ))}
          </span>
          <span>{live} live</span>
        </span>
      ),
    }
  }
  if (id === "roadmap") {
    const counts = roadmapCounts(rows.roadmap)
    return {
      led: ledState({
        touched: touched ?? 0,
        needsAttention: signal || counts.blocked > 0,
      }),
      line: signal ? `${line} · no signal` : line,
      extra: <span>{counts.open} open · {counts.blocked} blocked</span>,
    }
  }
  if (id === "logs") {
    const blocked = rows.logs.some((row) => row.status === "Blocked")
    return {
      led: ledState({ touched: touched ?? 0, needsAttention: signal || blocked }),
      line: signal ? `${line} · no signal` : line,
      extra: <span>Last {lastLogDate(rows.logs) ?? "none"}</span>,
    }
  }
  return {
    led: ledState({ touched: touched ?? 0, needsAttention: signal }),
    line: signal ? `${line} · no signal` : line,
    extra: null,
  }
}

function hostFace(count: number): { led: LedState; line: string; extra: null } {
  return { led: count > 0 ? "active" : "off", line: `${count} live`, extra: null }
}

function CertBar({ split }: { split: { certified: number; draft: number; needsReview: number } }) {
  const total = Math.max(1, split.certified + split.draft + split.needsReview)
  return (
    <span className="cert" aria-label={`${split.certified} certified, ${split.draft} draft, ${split.needsReview} needs review`}>
      <i className="cert-ok" style={{ width: `${(split.certified / total) * 100}%` }} />
      <i className="cert-draft" style={{ width: `${(split.draft / total) * 100}%` }} />
      <i className="cert-review" style={{ width: `${(split.needsReview / total) * 100}%` }} />
    </span>
  )
}

function sourceOf(id: NodeId, data: SystemData) {
  if (id === "memories" || id === "skills" || id === "lessons" || id === "logs" || id === "documents" || id === "builds" || id === "roadmap") {
    return data[id]
  }
  return null
}

function touchedFor(
  id: NodeId,
  rows: SystemRows,
  activityWindow: ActivityWindow,
  today: string,
): number | null {
  if (id === "memories") return touchedCount(rows.memories.map((row) => row.date), activityWindow, today)
  if (id === "skills") return touchedCount(rows.skills.map((row) => row.lastUpdated), activityWindow, today)
  if (id === "lessons") return touchedCount(rows.lessons.map((row) => row.date), activityWindow, today)
  if (id === "logs") return touchedCount(rows.logs.map((row) => row.date), activityWindow, today)
  if (id === "documents") return touchedCount(rows.documents.map((row) => row.date), activityWindow, today)
  if (id === "builds") return touchedCount(rows.builds.map((row) => row.date), activityWindow, today)
  if (id === "roadmap") {
    const dates = rows.roadmap.map((row) => row.lastEdited)
    if (dates.every((date) => !date)) return null
    return touchedCount(dates, activityWindow, today)
  }
  return null
}

function edgeWeight(
  edge: GraphEdge,
  writes: ReturnType<typeof agentWriteCounts>,
  certified: { memories: number; lessons: number },
  deploy: ReturnType<typeof deploySummary>,
): number {
  if (edge.kind === "write") {
    const agent = agentName(edge.from)
    if (!agent) return 0
    if (edge.to === "memories" || edge.to === "logs" || edge.to === "documents" || edge.to === "lessons") {
      return writes[agent][edge.to]
    }
  }
  if (edge.kind === "certify") {
    if (edge.to === "memories") return certified.memories
    if (edge.to === "lessons") return certified.lessons
  }
  if (edge.kind === "deploy") {
    if (edge.to === "github") return deploy.repos
    if (edge.to === "host-mmalmeida") return deploy.hosts["mmalmeida.dev"]
    if (edge.to === "host-vercel") return deploy.hosts["vercel.app"]
    if (edge.to === "host-notion") return deploy.hosts.notion
    if (edge.to === "host-releases") return deploy.hosts["github-releases"]
    if (edge.to === "host-other") return deploy.hosts.other
  }
  return 1
}

function agentName(id: NodeId): string | null {
  if (id === "claude") return "Claude"
  if (id === "gemini") return "Gemini"
  if (id === "notion-ai") return "Notion AI"
  if (id === "chatgpt") return "ChatGPT"
  if (id === "other") return "Other"
  return null
}

function agentFan(from: NodeId, to: NodeId): number {
  const id = agentName(from) ? from : agentName(to) ? to : null
  if (!id) return 0
  const order: NodeId[] = ["marcelo", "claude", "gemini", "notion-ai", "chatgpt", "other"]
  return order.indexOf(id) * 6
}

function columnIndex(id: NodeId): number {
  return COLUMNS.findIndex((column) => column.id === NODE_BY_ID[id].column)
}

function route(
  from: Box,
  to: Box,
  stacked: boolean,
  loop: "self" | "loop" | "none",
  fromCol: number,
  toCol: number,
  channelY: number,
  columns: Map<number, Box>,
  fan = 0,
): string {
  if (loop === "self") {
    const x = from.x + 18
    const y = from.y + from.h
    return rounded([
      { x, y },
      { x, y: y + 12 },
      { x: from.x + from.w - 18, y: y + 12 },
      { x: from.x + from.w - 18, y },
    ])
  }
  if (loop === "loop") {
    const upper = from.y <= to.y ? from : to
    const lower = from.y <= to.y ? to : from
    const x = upper.x + 22
    return rounded([
      { x, y: lower.y },
      { x, y: upper.y + upper.h },
    ])
  }
  if (stacked) {
    const x1 = from.x + from.w / 2
    const y1 = from.y + from.h
    const x2 = to.x + to.w / 2
    const y2 = to.y
    const mid = (y1 + y2) / 2
    return rounded([
      { x: x1, y: y1 },
      { x: x1, y: mid },
      { x: x2, y: mid },
      { x: x2, y: y2 },
    ])
  }
  const goingRight = fromCol <= toCol
  const x1 = goingRight ? from.x + from.w : from.x
  const y1 = from.y + from.h / 2
  const x2 = goingRight ? to.x : to.x + to.w
  const y2 = to.y + to.h / 2
  const span = Math.abs(toCol - fromCol)

  if (fromCol === toCol) {
    const upper = from.y <= to.y ? from : to
    const lower = from.y <= to.y ? to : from
    const gap = lower.y - (upper.y + upper.h)
    if (gap >= 0 && gap < 36) {
      const x = upper.x + Math.min(upper.w, lower.w) / 2
      return rounded([
        { x, y: upper.y + upper.h },
        { x, y: lower.y },
      ])
    }
    const left = Math.min(from.x, to.x) - 14
    const rail = left >= 8 ? left : Math.max(from.x + from.w, to.x + to.w) + 14
    const useLeft = rail < Math.min(from.x, to.x)
    const exit = useLeft ? from.x : from.x + from.w
    const enter = useLeft ? to.x : to.x + to.w
    return rounded([
      { x: exit, y: y1 },
      { x: rail, y: y1 },
      { x: rail, y: y2 },
      { x: enter, y: y2 },
    ])
  }

  if (span === 1) {
    const gap = (x1 + x2) / 2
    return rounded([
      { x: x1, y: y1 },
      { x: gap, y: y1 },
      { x: gap, y: y2 + fan },
      { x: x2, y: y2 },
    ])
  }

  const sourceCol = columns.get(fromCol)
  const targetCol = columns.get(toCol)
  const out = goingRight
    ? (sourceCol ? sourceCol.x + sourceCol.w + 12 : x1 + 14)
    : (sourceCol ? sourceCol.x - 12 : x1 - 14)
  const inn = goingRight
    ? (targetCol ? targetCol.x - 12 : x2 - 14)
    : (targetCol ? targetCol.x + targetCol.w + 12 : x2 + 14)
  return rounded([
    { x: x1, y: y1 },
    { x: out, y: y1 },
    { x: out, y: channelY },
    { x: inn, y: channelY },
    { x: inn, y: y2 },
    { x: x2, y: y2 },
  ])
}

function laneBelow(
  fromCol: number,
  toCol: number,
  columns: Map<number, Box>,
  boxes: Map<NodeId, Box>,
  slot: number,
): number {
  const start = Math.min(fromCol, toCol)
  const end = Math.max(fromCol, toCol)
  let floor = 0
  for (const [id, box] of boxes) {
    const col = columnIndex(id)
    if (col > start && col < end) floor = Math.max(floor, box.y + box.h)
  }
  if (floor === 0) {
    const mid = columns.get(start + 1)
    floor = mid ? mid.y + 24 : 40
  }
  return floor + 16 + (slot % 4) * 5
}

function rounded(points: Point[]): string {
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

function junctions(wires: Wire[]): Point[] {
  const counts = new Map<string, Point>()
  const seen = new Map<string, number>()
  for (const wire of wires) {
    const match = wire.d.match(/M ([-\d.]+) ([-\d.]+)/)
    if (!match) continue
    const key = `${Math.round(Number(match[1]))}:${Math.round(Number(match[2]))}`
    seen.set(key, (seen.get(key) ?? 0) + 1)
    counts.set(key, { x: Number(match[1]), y: Number(match[2]) })
  }
  return [...seen.entries()]
    .filter(([, count]) => count > 2)
    .map(([key]) => counts.get(key)!)
}

export function proofWrites(rows: SystemRows, today: string): number {
  return writeTotal(agentWriteCounts(rows, "30", today), marceloCertifications(rows, "30", today))
}

export function columnArrows(): Array<{ from: number; to: number }> {
  return [0, 1, 2, 3].map((index) => ({ from: index, to: index + 1 }))
}

export function proofRows(data: SystemData): { text: string; capped: boolean } {
  const sources = [data.memories, data.skills, data.lessons, data.logs, data.documents, data.builds, data.roadmap]
  const capped = sources.some((source) => source.capped)
  const total = sources.reduce((sum, source) => sum + source.total, 0)
  return { text: capped ? "2.000+" : String(total), capped }
}