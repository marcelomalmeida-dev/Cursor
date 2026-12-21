import { useEffect, useMemo, useState } from "react"
import { NotionPage } from "@notionhq/custom-blocks/pages"
import { openPage } from "@notionhq/custom-blocks/navigation"
import { Detail } from "./Detail"
import { proofRows, proofWrites } from "./proof"
import { SchematicView } from "./Schematic"
import type { ActivityWindow } from "./metrics"
import type { NodeId } from "./graph"
import { defaultBuild } from "./trace"
import { TraceView } from "./Trace"
import { rowsOf, type SystemData } from "./useSystemData"

export type ViewId = "trace" | "schematic"

type Props = {
  theme: "light" | "dark"
  data: SystemData
  preview?: boolean
  initial?: {
    view?: ViewId
    sel?: string
    build?: string
    hover?: string
    select?: string
    window?: ActivityWindow
  }
  onWindowChange?: (window: ActivityWindow) => void
}

const VIEWS: Array<{ id: ViewId; label: string }> = [
  { id: "trace", label: "Build trace" },
  { id: "schematic", label: "System schematic" },
]
const WINDOWS: Array<{ id: ActivityWindow; label: string }> = [
  { id: "30", label: "30 days" },
  { id: "7", label: "7 days" },
  { id: "all", label: "All time" },
]
const BUILD_KEY = "asm:build"

export function App({ theme, data, preview = false, initial, onWindowChange }: Props) {
  const [view, setView] = useState<ViewId>(initial?.view ?? "trace")
  const [window, setWindow] = useState<ActivityWindow>(initial?.window ?? "30")
  const [selected, setSelected] = useState<NodeId | null>(
    initial?.sel ? (initial.sel as NodeId) : null,
  )
  const rows = useMemo(() => rowsOf(data), [data])
  const [build, setBuild] = useState<string | null>(() => initial?.build ?? readStored())
  const today = new Date().toISOString().slice(0, 10)
  const totals = proofRows(data)
  const writes = proofWrites(rows, today)
  const loading = data.builds.status === "loading" || data.logs.status === "loading"

  // Fall back to the most recently worked build once rows arrive.
  useEffect(() => {
    if (rows.builds.length === 0) return
    if (build && rows.builds.some((row) => row.id === build)) return
    const pick = defaultBuild(rows)
    if (pick) setBuild(pick)
  }, [rows, build])

  function pickBuild(id: string) {
    setBuild(id)
    setView("trace")
    try {
      localStorage.setItem(BUILD_KEY, id)
    } catch {
      // Storage can be blocked inside the frame; the pick still works for this session.
    }
  }

  async function openRow(pageId: string) {
    if (preview) return
    await openPage(NotionPage.fromId(pageId), { mode: "side_peek" })
  }

  async function openDatabase(url: string) {
    if (preview) return
    const id = url.split("/p/")[1]
    if (!id) return
    await openPage(NotionPage.fromId(id), { mode: "side_peek" })
  }

  return (
    <main className="app" data-map-theme={theme}>
      <header className="head">
        <h1>
          <Symbol />
          <span>
            How my AI system moves information<span className="stop">.</span>
          </span>
        </h1>
        <p className="lede">
          {view === "trace"
            ? "Pick a build to follow what fed it, who worked on it, which shared skills it ran through and where it shipped. Click any block to inspect it."
            : "Agents write into the Vault on one bus, Marcelo certifies, and every agent reads the rules and memory before it works. Hover a database to follow its wires, click it for detail."}
        </p>
        <p className="proof">
          {data.posts.status === "no-signal" ? 7 : 8} databases · {totals.text} rows · {writes} writes in the last 30 days
        </p>
        <div className="toggles">
          <div className="seg" role="tablist" aria-label="View">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                className={view === item.id ? "on" : ""}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {view !== "trace" && (
            <div className="seg" role="tablist" aria-label="Activity window">
              {WINDOWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={window === item.id}
                  className={window === item.id ? "on" : ""}
                  onClick={() => {
                    setWindow(item.id)
                    onWindowChange?.(item.id)
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {view === "trace" ? (
        <TraceView
          rows={rows}
          buildId={build}
          onBuild={pickBuild}
          onOpen={(id) => void openRow(id)}
          loading={loading}
          initialHover={initial?.hover}
          initialSelect={initial?.select}
        />
      ) : (
        <div className={`stage schem-stage${selected ? " has-detail" : ""}`}>
          <SchematicView
            rows={rows}
            activityWindow={window}
            today={today}
            selected={selected}
            initialHover={initial?.hover}
            onSelect={(id) => {
              if (id === "builds") {
                setView("trace")
                return
              }
              setSelected((current) => (current === id ? null : id))
            }}
          />
          {selected && (
            <Detail
              selected={selected}
              rows={rows}
              window={window}
              today={today}
              preview={preview}
              onOpen={(id) => void openRow(id)}
              onOpenDatabase={(url) => void openDatabase(url)}
            />
          )}
        </div>
      )}
    </main>
  )
}

function readStored(): string | null {
  try {
    return localStorage.getItem(BUILD_KEY)
  } catch {
    return null
  }
}

/** Marcelo's mark. Proportions and sharp corners are fixed by the brand system. */
function Symbol() {
  return (
    <svg className="symbol" width="24" height="24" viewBox="10 70 432 372" aria-hidden="true">
      <g fill="var(--bright)">
        <rect x="36" y="132" width="328" height="24" />
        <rect x="116" y="244" width="252" height="24" />
        <rect x="20" y="356" width="344" height="24" />
        <rect x="388" y="80" width="24" height="352" />
      </g>
      <rect x="368" y="224" width="64" height="64" fill="var(--signal)" />
    </svg>
  )
}
