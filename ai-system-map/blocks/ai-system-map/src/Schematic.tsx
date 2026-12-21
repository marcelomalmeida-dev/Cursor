import { useMemo, useState, type KeyboardEvent } from "react"
import type { NodeId } from "./graph"
import type { ActivityWindow, SystemRows } from "./metrics"
import {
  GEO,
  buildSchematic,
  focusSet,
  layoutSchematic,
  type Card,
  type PlacedComponent,
  type PlacedPin,
  type RoutedWire,
} from "./schematic"

type Props = {
  rows: SystemRows
  activityWindow: ActivityWindow
  today: string
  selected: NodeId | null
  onSelect: (id: NodeId) => void
  initialHover?: string
}

const MARKERS = ["relation", "write", "certify", "read", "out", "active"] as const

/**
 * The Vault drawn as an ERD on a schematic sheet. Databases are components with their
 * properties as pins, relations carry ERD cardinality, agents drive one write bus, Marcelo
 * drives the certify rail, and the rules loop back over the top on the read rail.
 */
export function SchematicView({ rows, activityWindow, today, selected, onSelect, initialHover }: Props) {
  const schematic = useMemo(() => buildSchematic(rows, activityWindow, today), [rows, activityWindow, today])
  const layout = useMemo(() => layoutSchematic(schematic), [schematic])
  const [hover, setHover] = useState<NodeId | null>((initialHover as NodeId) ?? null)
  const focus = hover ?? selected
  const lit = useMemo(() => focusSet(focus, layout.wires), [focus, layout.wires])
  const dimmed = (id: NodeId) => focus !== null && !lit.nodes.has(id)
  const wireCount = layout.wires.filter((w) => w.kind === "relation").length

  const interact = (id: NodeId, label: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": label,
    "aria-pressed": selected === id,
    onMouseEnter: () => setHover(id),
    onMouseLeave: () => setHover(null),
    onFocus: () => setHover(id),
    onBlur: () => setHover(null),
    onClick: () => onSelect(id),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault()
        onSelect(id)
      }
    },
  })

  const ordered = [...layout.wires].sort((a, b) => Number(lit.wires.has(a.id)) - Number(lit.wires.has(b.id)))
  const { titleBlock: tb, rails, junction } = layout
  const rev = new Date(`${today}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })

  return (
    <section className="schem-wrap" aria-label="Vault schematic">
      <div className="schem-scroll">
        <svg
          className={`schem${focus ? " has-focus" : ""}`}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          role="group"
        >
          <defs>
            {MARKERS.map((kind) => (
              <marker
                key={kind}
                id={`sch-arrow-${kind}`}
                viewBox="0 0 6 7"
                refX="0"
                refY="3.5"
                markerWidth="6"
                markerHeight="7"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <polygon points="0,0 6,3.5 0,7" className={`sch-arrow sch-arrow-${kind}`} />
              </marker>
            ))}
          </defs>

          {/* Rail labels */}
          <text className="sch-rail-label" x={rails.readX + 8} y={rails.topY - 8}>
            Read before work: Soul, Skills and Memories loop back to every agent
          </text>

          {/* Wires under everything */}
          <g className="sch-wires">
            {ordered.map((wire) => (
              <Wire key={wire.id} wire={wire} active={lit.wires.has(wire.id)} dim={focus !== null && !lit.wires.has(wire.id)} />
            ))}
          </g>

          {/* Junction dots */}
          {layout.dots.map((dot) => {
            const on = focus !== null && dot.ends.includes(focus)
            return (
              <circle
                key={`${dot.net}:${dot.x}:${dot.y}`}
                className={`sch-dot sch-dot-${netKind(dot.net)}${on ? " is-active" : ""}${focus && !on ? " is-dim" : ""}`}
                cx={dot.x}
                cy={dot.y}
                r={2.75}
              />
            )
          })}

          {/* The junction where every agent's work meets the Vault */}
          <rect className="sch-junction" x={junction.x - 6.5} y={junction.y - 6.5} width={13} height={13} />

          {/* Sources */}
          {layout.sources.map((s) => {
            const isMarcelo = s.id === "marcelo"
            const name = s.id === "gemini" ? "Gemini" : s.name
            const sub = s.id === "gemini" ? "Antigravity" : isMarcelo ? "certifies" : "agent"
            return (
              <g
                key={s.id}
                className={`sch-src${dimmed(s.id) ? " is-dim" : ""}${selected === s.id ? " is-selected" : ""}`}
                {...interact(s.id, `${s.ref} ${s.name}: ${s.split}`)}
              >
                <title>{`${s.ref} ${s.name}: ${s.split}`}</title>
                <rect className="sch-box" x={s.x} y={s.y} width={s.w} height={s.h} />
                <circle className={`sch-sym${isMarcelo ? " is-pass" : ""}`} cx={s.x + 16} cy={s.y + s.h / 2} r={8} />
                <path className="sch-sym-mark" d={`M${s.x + 12} ${s.y + s.h / 2} H${s.x + 20} M${s.x + 16} ${s.y + s.h / 2 - 4} V${s.y + s.h / 2 + 4}`} />
                <text className="sch-ref" x={s.x + 32} y={s.y + 18}>
                  {s.ref}
                </text>
                <text className="sch-src-name" x={s.x + 52} y={s.y + 18}>
                  {name}
                </text>
                <text className="sch-count" x={s.x + s.w - 10} y={s.y + 18} textAnchor="end">
                  {s.writes}
                </text>
                <text className="sch-sub" x={s.x + 32} y={s.y + 35}>
                  {sub}
                </text>
                <text className="sch-sub" x={s.x + s.w - 10} y={s.y + 35} textAnchor="end">
                  {isMarcelo ? "certified" : "writes"}
                </text>
              </g>
            )
          })}

          <text className="sch-caption" x={GEO.srcX} y={layout.sources[layout.sources.length - 1].y + GEO.srcH + 30}>
            <tspan x={GEO.srcX}>V0 certifies. V1 to V4 drive</tspan>
            <tspan x={GEO.srcX} dy={18}>one write bus. The orange</tspan>
            <tspan x={GEO.srcX} dy={18}>junction is where every</tspan>
            <tspan x={GEO.srcX} dy={18}>agent's work meets the Vault.</tspan>
          </text>

          {/* Components */}
          {layout.components.map((c) => (
            <ComponentBox
              key={c.id}
              c={c}
              dim={dimmed(c.id)}
              selected={selected === c.id}
              props={interact(c.id, `${c.ref} ${c.name}${c.rows !== null ? `, ${c.rows} rows` : ""}`)}
            />
          ))}

          {/* Output connectors */}
          {layout.outputs.map((o) => (
            <g key={o.id} className={`sch-out${dimmed(o.id) ? " is-dim" : ""}`}>
              <rect className="sch-box" x={o.x} y={o.y} width={o.w} height={o.h} />
              {[0, 1, 2].map((i) => (
                <rect key={i} className="sch-out-pin" x={o.x + o.w - 9} y={o.y + 8 + i * 8} width={4} height={4} />
              ))}
              <text className="sch-ref" x={o.x + 10} y={o.y + 23}>
                {o.ref}
              </text>
              <text className="sch-out-name" x={o.x + 32} y={o.y + 23}>
                {o.name}
              </text>
              <text className="sch-count" x={o.x + o.w - 18} y={o.y + 23} textAnchor="end">
                {o.count}
              </text>
            </g>
          ))}

          {/* Title block, as on a drawing sheet */}
          <g className="sch-title">
            <rect className="sch-tb" x={tb.x} y={tb.y} width={tb.w} height={tb.h} />
            <line className="sch-tb-rule" x1={tb.x} y1={tb.y + 26} x2={tb.x + tb.w} y2={tb.y + 26} />
            <line className="sch-tb-rule" x1={tb.x + 240} y1={tb.y} x2={tb.x + 240} y2={tb.y + tb.h} />
            <text className="sch-tb-name" x={tb.x + 10} y={tb.y + 18}>
              AI system<tspan className="sch-stop">.</tspan> Vault schematic
            </text>
            <text className="sch-tb-cell" x={tb.x + 250} y={tb.y + 18}>
              Sheet 1 of 1
            </text>
            <text className="sch-tb-cell" x={tb.x + 10} y={tb.y + 44}>
              {layout.components.length} components · {wireCount} relations · {layout.outputs.length} outputs
            </text>
            <text className="sch-tb-cell" x={tb.x + 250} y={tb.y + 44}>
              Rev {rev}
            </text>
          </g>
        </svg>
      </div>

      <ul className="sch-legend" aria-label="Legend">
        <li>
          <LegendWire className="sch-wire sch-wire-relation" /> Relation, with ERD marks
          <CardGlyph card="1" /> one <CardGlyph card="n" /> many
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-write" /> Write bus
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-certify" /> Certify rail
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-read is-dashed" /> Read rail
        </li>
        <li>
          <svg width="14" height="14" aria-hidden="true">
            <rect className="sch-pin-key" x="4" y="4" width="6" height="6" />
          </svg>
          Key
          <svg width="14" height="14" aria-hidden="true">
            <rect className="sch-pin-rel" x="4.5" y="4.5" width="5" height="5" />
          </svg>
          Relation pin
        </li>
        <li>
          <svg width="18" height="12" aria-hidden="true">
            <g className="sch-wire sch-wire-write">
              <path d="M0 9 H5 A4 4 0 0 1 13 9 H18" />
            </g>
          </svg>
          Wires that hop do not connect
        </li>
      </ul>
    </section>
  )
}

function netKind(net: string): string {
  if (net === "write" || net === "read" || net === "certify") return net
  if (net.includes(":repo") || net.includes(":live")) return "out"
  return "relation"
}

function Wire({ wire, active, dim }: { wire: RoutedWire; active: boolean; dim: boolean }) {
  const cls = [
    "sch-wire",
    `sch-wire-${wire.kind}`,
    wire.dashed ? "is-dashed" : "",
    active ? "is-active" : "",
    dim ? "is-dim" : "",
  ]
    .filter(Boolean)
    .join(" ")
  const marks = wire.card ? cardMarks(wire.points, wire.card) : null
  return (
    <g className={cls}>
      <path d={wire.d} markerEnd={wire.arrow ? `url(#sch-arrow-${active ? "active" : wire.kind})` : undefined} />
      {marks && <path className="sch-card" d={marks} />}
    </g>
  )
}

/** ERD marks just outside each terminal: a bar for one, a crow's foot for many. */
function cardMarks(points: Array<[number, number]>, card: [Card, Card]): string {
  const end = (tip: [number, number], next: [number, number], kind: Card) => {
    const [x, y] = tip
    const dir = Math.sign(next[0] - x) || 1
    if (kind === "1") return `M${x + dir * 8} ${y - 5} V${y + 5}`
    return `M${x} ${y - 5} L${x + dir * 9} ${y} M${x} ${y + 5} L${x + dir * 9} ${y} M${x + dir * 12} ${y - 5} V${y + 5}`
  }
  const n = points.length
  return `${end(points[0], points[1], card[0])} ${end(points[n - 1], points[n - 2], card[1])}`
}

function ComponentBox({
  c,
  dim,
  selected,
  props,
}: {
  c: PlacedComponent
  dim: boolean
  selected: boolean
  props: Record<string, unknown>
}) {
  return (
    <g className={`sch-comp${dim ? " is-dim" : ""}${selected ? " is-selected" : ""}`} {...props}>
      <rect className="sch-box" x={c.x} y={c.y} width={c.w} height={c.h} />
      <text className="sch-ref" x={c.x + 12} y={c.y + 21}>
        {c.ref}
      </text>
      <text className="sch-name" x={c.x + 38} y={c.y + 21}>
        {c.name}
      </text>
      {c.rows !== null && (
        <text className="sch-count" x={c.x + c.w - 24} y={c.y + 21} textAnchor="end">
          {c.rows} rows
        </text>
      )}
      <circle className={`sch-led sch-led-${c.led}`} cx={c.x + c.w - 12} cy={c.y + 16.5} r={3.5} />
      <text className="sch-sub" x={c.x + 12} y={c.y + 39}>
        {c.role}
      </text>
      {c.touched ? (
        <text className="sch-new" x={c.x + c.w - 12} y={c.y + 39} textAnchor="end">
          {c.touched} new
        </text>
      ) : null}
      <line className="sch-rule" x1={c.x} y1={c.y + GEO.head - 6} x2={c.x + c.w} y2={c.y + GEO.head - 6} />
      {c.pinsAt.map((pin) => (
        <PinRow key={pin.id} c={c} pin={pin} />
      ))}
    </g>
  )
}

function PinRow({ c, pin }: { c: PlacedComponent; pin: PlacedPin }) {
  const gx = c.x + 12
  const y = pin.y
  const edge = pin.side === "l" ? c.x : c.x + c.w
  return (
    <g className={`sch-pin sch-pin-${pin.kind}`}>
      {pin.tx !== null && (
        <>
          <line className="sch-stub" x1={edge} y1={y} x2={pin.tx} y2={y} />
          <circle className="sch-term" cx={pin.tx} cy={y} r={2.5} />
        </>
      )}
      <PinGlyph kind={pin.kind} x={gx} y={y} />
      <text className="sch-pin-label" x={c.x + 26} y={y + 4.5}>
        {pin.label}
      </text>
      {pin.kind === "state" ? (
        <text className={`sch-pin-state${pin.fault ? " is-fault" : ""}`} x={c.x + 26} y={y + 21}>
          {pin.note}
        </text>
      ) : (
        <text className="sch-pin-note" x={c.x + c.w - 12} y={y + 4.5} textAnchor="end">
          {pin.note}
        </text>
      )}
    </g>
  )
}

function PinGlyph({ kind, x, y }: { kind: PlacedPin["kind"]; x: number; y: number }) {
  switch (kind) {
    case "key":
      return <rect className="sch-pin-key" x={x} y={y - 3} width={6} height={6} />
    case "relation":
      return <rect className="sch-pin-rel" x={x + 0.5} y={y - 2.5} width={5} height={5} />
    case "agent":
    case "certify":
      return <polygon className={`sch-pin-in sch-pin-in-${kind}`} points={`${x},${y - 3.5} ${x + 6},${y} ${x},${y + 3.5}`} />
    case "read":
      return <polygon className="sch-pin-read" points={`${x + 6},${y - 3.5} ${x},${y} ${x + 6},${y + 3.5}`} />
    case "out":
      return <polygon className="sch-pin-out" points={`${x},${y - 3.5} ${x + 6},${y} ${x},${y + 3.5}`} />
    case "state":
      return (
        <g className="sch-pin-meter">
          <rect x={x} y={y - 4} width={2} height={8} />
          <rect x={x + 4} y={y - 1} width={2} height={5} />
        </g>
      )
  }
}

function LegendWire({ className }: { className: string }) {
  return (
    <svg width="24" height="10" aria-hidden="true">
      <g className={className}>
        <path d="M0 5 H24" />
      </g>
    </svg>
  )
}

function CardGlyph({ card }: { card: Card }) {
  return (
    <svg width="16" height="12" aria-hidden="true" className="sch-wire sch-wire-relation">
      <path d="M0 6 H16" />
      <path className="sch-card" d={card === "1" ? "M8 1 V11" : "M4 1 L13 6 M4 11 L13 6 M16 1 V11"} />
    </svg>
  )
}
