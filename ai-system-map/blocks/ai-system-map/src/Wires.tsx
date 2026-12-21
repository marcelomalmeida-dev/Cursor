import { useLayoutEffect, useRef, useState } from "react"

export type WireKind = "informs" | "uses" | "corrects" | "verifies" | "shared"

export type WireSpec = {
  from: string
  to: string
  kind: WireKind
  /** On the hovered chain. */
  active: boolean
  /** Something else is hovered. */
  dim: boolean
}

type Drawn = { id: string; d: string; kind: WireKind; active: boolean; dim: boolean; dashed: boolean }

const RADIUS = 6
const GUTTER = 12

/**
 * Pure-geometry wire layer. Cards are HTML with `data-key` inside the layer's parent; it reads their boxes and
 * draws orthogonal wires with rounded corners under them. No text lives in the SVG.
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

  // The layer measures its own parent: the column grid it sits in.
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
          return {
            left: r.left - box.left,
            right: r.right - box.left,
            top: r.top - box.top,
            bottom: r.bottom - box.top,
            cy: r.top - box.top + Math.min(22, r.height / 2),
          }
        }
        const fan = new Map<string, number>()
        const next: Drawn[] = []
        for (const edge of edges) {
          const a = rectOf(edge.from)
          const b = rectOf(edge.to)
          if (!a || !b) continue
          const id = `${edge.from}>${edge.to}`
          let d: string
          if (b.left >= a.right - 2) {
            // Left to right across a column gap. Fan wires from one source a few px apart.
            const lane = fan.get(edge.from) ?? fan.size % 5
            fan.set(edge.from, lane)
            const mid = a.right + (b.left - a.right) / 2 + (lane - 2) * 3
            d = orthogonal(a.right, a.cy, mid, b.left - 7, b.cy)
          } else if (a.left >= b.right - 2) {
            const mid = b.right + (a.left - b.right) / 2
            d = orthogonal(a.left, a.cy, mid, b.right + 7, b.cy)
          } else {
            // Same column: a bracket on the right edge.
            const x = Math.max(a.right, b.right) + GUTTER
            const y1 = a.cy
            const y2 = b.cy
            d = bracket(a.right, y1, x, b.right + 7, y2)
          }
          next.push({
            id,
            d,
            kind: edge.kind,
            active: edge.active,
            dim: edge.dim,
            dashed: edge.kind === "corrects",
          })
        }
        // Active wires last so they draw on top.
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
      {paths.map((path) => (
        <path
          key={path.id}
          d={path.d}
          className={[
            "wire",
            `wire-${path.kind}`,
            path.dashed ? "is-dashed" : "",
            path.active ? "is-active" : "",
            path.dim ? "is-dim" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          markerEnd={`url(#arrow-${path.active ? "active" : path.kind})`}
        />
      ))}
    </svg>
  )
}

function orthogonal(x1: number, y1: number, mid: number, x2: number, y2: number): string {
  if (Math.abs(y1 - y2) < 1) return `M${x1} ${y1} H${x2}`
  const dir = y2 > y1 ? 1 : -1
  const r = Math.min(RADIUS, Math.abs(y2 - y1) / 2, Math.abs(mid - x1), Math.abs(x2 - mid))
  return [
    `M${x1} ${y1}`,
    `H${mid - r}`,
    `Q${mid} ${y1} ${mid} ${y1 + dir * r}`,
    `V${y2 - dir * r}`,
    `Q${mid} ${y2} ${mid + r} ${y2}`,
    `H${x2}`,
  ].join(" ")
}

function bracket(x1: number, y1: number, x: number, x2: number, y2: number): string {
  const dir = y2 > y1 ? 1 : -1
  const r = Math.min(RADIUS, Math.abs(y2 - y1) / 2)
  return [
    `M${x1} ${y1}`,
    `H${x - r}`,
    `Q${x} ${y1} ${x} ${y1 + dir * r}`,
    `V${y2 - dir * r}`,
    `Q${x} ${y2} ${x - r} ${y2}`,
    `H${x2}`,
  ].join(" ")
}

function cssEscape(value: string): string {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/"/g, '\\"')
}
