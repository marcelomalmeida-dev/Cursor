import { useLayoutEffect, useRef, useState } from "react"
import { pathWithHops, type Point } from "./schematic"

export type WireKind = "informs" | "uses" | "corrects" | "verifies" | "shared"

export type WireSpec = {
  from: string
  to: string
  kind: WireKind
  /** On the lit chain. */
  active: boolean
  /** Something else is lit. */
  dim: boolean
}

type Drawn = {
  id: string
  d: string
  kind: WireKind
  active: boolean
  dim: boolean
  dashed: boolean
  terminals: Point[]
}

const STUB = 8
const LANE = 6
/** Wires attach level with the card's header row, like a pin on a component. */
const PIN_Y = 15

/**
 * Schematic wire layer. Cards are HTML with `data-key` inside the layer's parent; it reads
 * their boxes and draws square-cornered wires between terminals on the card edges, with a
 * hop wherever wires from different sources cross. No text lives in the SVG.
 */
export function Wires({
  edges,
  version,
}: {
  edges: WireSpec[]
  /** Bump when cards are added or removed so the layer re-measures. */
  version: string
}) {
  const [paths, setPaths] = useState<Drawn[]>([])
  const [size, setSize] = useState({ w: 0, h: 0 })
  const svgRef = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const root = svgRef.current?.parentElement
    if (!root) return
    let frame = 0

    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = root.getBoundingClientRect()
        setSize({ w: root.scrollWidth, h: root.scrollHeight })
        const rectOf = (key: string) => {
          const el = root.querySelector<HTMLElement>(`[data-key="${cssEscape(key)}"]`)
          if (!el || el.offsetParent === null) return null
          const r = el.getBoundingClientRect()
          const left = Math.round(r.left - box.left)
          const right = Math.round(r.right - box.left)
          const top = Math.round(r.top - box.top)
          return { left, right, top, bottom: Math.round(r.bottom - box.top), cy: top + Math.min(PIN_Y, r.height / 2) }
        }

        // One lane per source within each gap, so a fan shares its trunk.
        const lanes = new Map<string, Map<string, number>>()
        const laneOf = (gap: string, source: string) => {
          const map = lanes.get(gap) ?? new Map<string, number>()
          lanes.set(gap, map)
          if (!map.has(source)) map.set(source, map.size)
          return map.get(source)!
        }

        const routed: Array<{
          id: string
          net: string
          points: Point[]
          kind: WireKind
          active: boolean
          dim: boolean
        }> = []
        for (const edge of edges) {
          const a = rectOf(edge.from)
          const b = rectOf(edge.to)
          if (!a || !b) continue
          const id = `${edge.from}>${edge.to}`
          let points: Point[]
          if (b.left >= a.right - 2) {
            const gap = `${a.right}`
            const width = b.left - a.right
            const lane = laneOf(gap, edge.from)
            const x = Math.round(a.right + Math.min(width / 2, STUB + 6 + lane * LANE))
            points = [[a.right, a.cy], [x, a.cy], [x, b.cy], [b.left - 7, b.cy]]
          } else if (a.left >= b.right - 2) {
            const x = Math.round(b.right + (a.left - b.right) / 2)
            points = [[a.left, a.cy], [x, a.cy], [x, b.cy], [b.right + 7, b.cy]]
          } else {
            // Same column: a bracket on the right edge.
            const gap = `r${Math.max(a.right, b.right)}`
            const lane = laneOf(gap, edge.from)
            const x = Math.max(a.right, b.right) + STUB + 4 + lane * LANE
            points = [[a.right, a.cy], [x, a.cy], [x, b.cy], [b.right + 7, b.cy]]
          }
          if (points[0][1] === points[points.length - 1][1]) points = [points[0], points[points.length - 1]]
          routed.push({ id, net: edge.from, points, kind: edge.kind, active: edge.active, dim: edge.dim })
        }

        const next: Drawn[] = routed.map((w) => ({
          id: w.id,
          d: pathWithHops(w, routed),
          kind: w.kind,
          active: w.active,
          dim: w.dim,
          dashed: w.kind === "corrects",
          terminals: [w.points[0]],
        }))
        // Lit wires last so they draw on top.
        next.sort((x, y) => Number(x.active) - Number(y.active))
        setPaths(next)
      })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    window.addEventListener("resize", measure)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [edges, version])

  return (
    <svg
      ref={svgRef}
      className="wires"
      width={size.w}
      height={size.h}
      viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
      aria-hidden="true"
    >
      <defs>
        {(["informs", "uses", "corrects", "verifies", "shared", "active"] as const).map((kind) => (
          <marker
            key={kind}
            id={`arrow-${kind}`}
            viewBox="0 0 6 7"
            refX="0"
            refY="3.5"
            markerWidth="6"
            markerHeight="7"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <polygon points="0,0 6,3.5 0,7" className={`arrow arrow-${kind}`} />
          </marker>
        ))}
      </defs>
      {paths.map((path) => {
        const cls = [
          "wire",
          `wire-${path.kind}`,
          path.dashed ? "is-dashed" : "",
          path.active ? "is-active" : "",
          path.dim ? "is-dim" : "",
        ]
          .filter(Boolean)
          .join(" ")
        return (
          <g key={path.id} className={cls}>
            <path d={path.d} markerEnd={`url(#arrow-${path.active ? "active" : path.kind})`} />
            {path.terminals.map(([x, y]) => (
              <circle key={`${x}:${y}`} className="term" cx={x} cy={y} r={2.5} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}

function cssEscape(value: string): string {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/"/g, '\\"')
}
