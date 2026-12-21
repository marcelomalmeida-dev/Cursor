import { useMemo, useState, type KeyboardEvent } from "react"
import type { NodeId } from "./graph"
import type { ActivityWindow, SystemRows } from "./metrics"
import {
  GEO,
  buildSchematic,
  columnX,
  focusSet,
  layoutSchematic,
  type PlacedComponent,
  type PlacedInputs,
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

const SOURCE_SUB: Partial<Record<NodeId, string>> = {
  marcelo: "certifies",
  gemini: "Antigravity",
  "grok-build": "coding agent",
}

/**
 * The Vault as a Braun signal-bus schematic. Databases are unbordered modules with their
 * properties as rows; agents feed one bus on Brushed Steel rails, Marcelo certifies on the
 * Industrial Green rail, the rules loop back on a dashed return, and the only orange at rest
 * is the junction where every agent's work meets the Vault.
 */
export function SchematicView({ rows, activityWindow, today, selected, onSelect, initialHover }: Props) {
  const schematic = useMemo(() => buildSchematic(rows, activityWindow, today), [rows, activityWindow, today])
  const layout = useMemo(() => layoutSchematic(schematic), [schematic])
  const [hover, setHover] = useState<NodeId | null>((initialHover as NodeId) ?? null)
  const focus = hover ?? selected
  const lit = useMemo(() => focusSet(focus, layout.wires), [focus, layout.wires])
  const dimmed = (id: NodeId) => focus !== null && !lit.nodes.has(id)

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
  const { rails, junction } = layout
  const outX = layout.outputs[0]?.x ?? columnX(3) + GEO.colW + 60
  const kickers: Array<[number, string]> = [
    [GEO.srcX, "Agents"],
    [columnX(1), "Written by agents"],
    [columnX(2), "Read before work"],
    [columnX(3), "Product"],
    [outX, "Deployed to"],
  ]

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

          {kickers.map(([x, label]) => (
            <text key={label} className="sch-kicker" x={x} y={20}>
              {label}
            </text>
          ))}

          <g className="sch-wires">
            {ordered.map((wire) => (
              <Wire key={wire.id} wire={wire} active={lit.wires.has(wire.id)} dim={focus !== null && !lit.wires.has(wire.id)} />
            ))}
          </g>

          {/* The bus junction: where every agent's work meets the Vault. The only orange at rest. */}
          <rect className="sch-junction" x={junction.x - 6.5} y={junction.y - 6.5} width={13} height={13} rx={1.5} />
          <text className="sch-rail-label" x={rails.readX + 8} y={rails.topY - 8}>
            Rules and memory return to every agent
          </text>

          {layout.sources.map((s) => {
            const name = s.id === "gemini" ? "Gemini" : s.name
            const idle = s.writes === 0 && s.id !== "marcelo"
            return (
              <g
                key={s.id}
                className={`sch-src${dimmed(s.id) ? " is-dim" : ""}${selected === s.id ? " is-selected" : ""}${idle ? " is-idle" : ""}`}
                {...interact(s.id, `${s.name}: ${s.split}`)}
              >
                <title>{`${s.name}: ${s.split}`}</title>
                <rect className="sch-box" x={s.x} y={s.y} width={s.w} height={s.h} rx={10} />
                <text className="sch-src-name" x={s.x + 14} y={s.y + 19}>
                  {name}
                </text>
                <text className="sch-count" x={s.x + s.w - 14} y={s.y + 19} textAnchor="end">
                  {s.writes}
                </text>
                <text className="sch-sub" x={s.x + 14} y={s.y + 35}>
                  {SOURCE_SUB[s.id] ?? "agent"}
                </text>
                <text className="sch-sub" x={s.x + s.w - 14} y={s.y + 35} textAnchor="end">
                  {s.id === "marcelo" ? "certified" : "writes"}
                </text>
              </g>
            )
          })}

          {layout.components.map((c) => (
            <ComponentBox
              key={c.id}
              c={c}
              dim={dimmed(c.id)}
              selected={selected === c.id}
              props={interact(c.id, `${c.name}${c.rows !== null ? `, ${c.rows} rows` : ""}`)}
            />
          ))}

          {layout.inputs && <InputsBox inputs={layout.inputs} dim={focus !== null} />}

          {layout.outputs.map((o) => (
            <g key={o.id} className={`sch-out${dimmed(o.id) ? " is-dim" : ""}`}>
              <rect className="sch-box" x={o.x} y={o.y} width={o.w} height={o.h} rx={6} />
              <text className="sch-out-name" x={o.x + 12} y={o.y + 23}>
                {o.name}
              </text>
              <text className="sch-count" x={o.x + o.w - 12} y={o.y + 23} textAnchor="end">
                {o.count}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <ul className="sch-legend" aria-label="Legend">
        <li>
          <LegendWire className="sch-wire sch-wire-write" /> Agent writes
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-certify" /> Marcelo certifies
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-read is-dashed" /> Read before work
        </li>
        <li>
          <LegendWire className="sch-wire sch-wire-relation" /> Relation between databases
        </li>
        <li>
          <svg width="14" height="14" aria-hidden="true">
            <rect className="sch-junction" x="0.5" y="0.5" width="13" height="13" rx="1.5" />
          </svg>
          Bus junction
        </li>
        {(layout.inputs || layout.components.some((c) => c.planned)) && (
          <li>
            <svg width="22" height="12" aria-hidden="true">
              <rect className="sch-legend-planned" x="0.75" y="0.75" width="20.5" height="10.5" rx="3" />
            </svg>
            Planned, on the roadmap
          </li>
        )}
        <li className="muted">Hover a database to follow its wires. Click it for detail.</li>
      </ul>
    </section>
  )
}

function Wire({ wire, active, dim }: { wire: RoutedWire; active: boolean; dim: boolean }) {
  const cls = [
    "sch-wire",
    `sch-wire-${wire.kind}`,
    wire.id === "rail:write" ? "is-bus" : "",
    wire.dashed ? "is-dashed" : "",
    active ? "is-active" : "",
    dim ? "is-dim" : "",
  ]
    .filter(Boolean)
    .join(" ")
  const start = wire.points[0]
  // Terminal circle where a rail leaves an agent or a relation leaves its row.
  const terminal = wire.id.startsWith("src:") || wire.kind === "relation"
  return (
    <g className={cls}>
      <path d={wire.d} markerEnd={wire.arrow ? `url(#sch-arrow-${active ? "active" : wire.kind})` : undefined} />
      {terminal && <circle className="sch-term" cx={start[0]} cy={start[1]} r={2.8} />}
    </g>
  )
}

/** Outside sources under the agents. Dashed until the intake item on the Junction roadmap is done. */
function InputsBox({ inputs, dim }: { inputs: PlacedInputs; dim: boolean }) {
  const { x, y, w, h } = inputs
  return (
    <g className={`sch-inputs${inputs.live ? "" : " is-planned"}${dim ? " is-dim" : ""}`}>
      <title>{inputs.live ? "Outside sources that feed the Vault" : "Planned: outside sources that will feed the Vault. Today they arrive through an agent in a chat."}</title>
      <rect className="sch-box" x={x} y={y} width={w} height={h} rx={10} />
      <text className="sch-src-name" x={x + 14} y={y + 21}>
        From outside
      </text>
      <text className="sch-sub" x={x + 14} y={y + 37}>
        {inputs.live ? "feeds the Vault" : "planned, via agents"}
      </text>
      {inputs.items.map((item) => (
        <g key={item.id} className={`sch-input is-${item.state.replace(" ", "-")}`}>
          <rect className="sch-input-led" x={x + 14} y={item.y - 4} width={7} height={7} rx={1.5} />
          <text className="sch-pin-label" x={x + 28} y={item.y + 3}>
            {item.name}
          </text>
          {item.state === "not connected" && (
            <text className="sch-pin-note" x={x + w - 14} y={item.y + 3} textAnchor="end">
              off
            </text>
          )}
        </g>
      ))}
    </g>
  )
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
    <g className={`sch-comp${dim ? " is-dim" : ""}${selected ? " is-selected" : ""}${c.planned ? " is-planned" : ""}`} {...props}>
      <rect className="sch-box" x={c.x} y={c.y} width={c.w} height={c.h} rx={10} />
      <text className="sch-name" x={c.x + 14} y={c.y + 25}>
        {c.name}
      </text>
      {c.rows !== null && (
        <text className="sch-count" x={c.x + c.w - 28} y={c.y + 25} textAnchor="end">
          {c.rows} rows
        </text>
      )}
      <circle className={`sch-led sch-led-${c.led}`} cx={c.x + c.w - 15.5} cy={c.y + 20.5} r={3.5} />
      <text className="sch-sub" x={c.x + 14} y={c.y + 44}>
        {c.role}
      </text>
      {c.touched ? (
        <text className="sch-sub" x={c.x + c.w - 14} y={c.y + 44} textAnchor="end">
          {c.touched} new
        </text>
      ) : null}
      <line className="sch-rule" x1={c.x + 14} y1={c.y + GEO.head - 4} x2={c.x + c.w - 14} y2={c.y + GEO.head - 4} />
      {c.pinsAt.map((pin) => (
        <PinRow key={pin.id} c={c} pin={pin} />
      ))}
    </g>
  )
}

function PinRow({ c, pin }: { c: PlacedComponent; pin: PlacedPin }) {
  const y = pin.y
  const edge = pin.side === "l" ? c.x : c.x + c.w
  return (
    <g className={`sch-pin sch-pin-${pin.kind}`}>
      {pin.tx !== null && <line className="sch-stub" x1={edge} y1={y} x2={pin.tx} y2={y} />}
      <text className="sch-pin-label" x={c.x + 14} y={y + 4.5}>
        {pin.label}
      </text>
      {pin.lines ? (
        pin.lines.map((line, i) => (
          <text key={line} className={`sch-pin-state${pin.fault ? " is-fault" : ""}`} x={c.x + 14} y={y + 22 + i * 18}>
            {line}
          </text>
        ))
      ) : (
        <text className="sch-pin-note" x={c.x + c.w - 14} y={y + 4.5} textAnchor="end">
          {pin.note}
        </text>
      )}
    </g>
  )
}

function LegendWire({ className }: { className: string }) {
  return (
    <svg width="24" height="10" aria-hidden="true">
      <g className={className}>
        <path d="M1 5 H23" />
      </g>
    </svg>
  )
}
