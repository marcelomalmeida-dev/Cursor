import { useEffect, useMemo, useState } from "react"
import { NotionPage } from "@notionhq/custom-blocks/pages"
import { openPage } from "@notionhq/custom-blocks/navigation"
import { Detail } from "./Detail"
import { MapView, proofRows, proofWrites } from "./Map"
import { TraceView } from "./Trace"
import { defaultBuildId } from "./trace"
import type { ActivityWindow } from "./metrics"
import type { NodeId } from "./graph"
import { rowsOf, type SystemData } from "./useSystemData"

export type ViewId = "trace" | "system"

type Props = {
  theme: "light" | "dark"
  data: SystemData
  preview?: boolean
  initial?: {
    view?: ViewId
    sel?: string
    window?: ActivityWindow
    build?: string
  }
  onWindowChange?: (window: ActivityWindow) => void
}

const WINDOWS: Array<{ id: ActivityWindow; label: string }> = [
  { id: "30", label: "30 days" },
  { id: "7", label: "7 days" },
  { id: "all", label: "All" },
]

const STORE = "asm:build"

export function App({ theme, data, preview = false, initial, onWindowChange }: Props) {
  const [view, setView] = useState<ViewId>(initial?.view === "system" ? "system" : "trace")
  const [window, setWindow] = useState<ActivityWindow>(initial?.window ?? "30")
  const [selected, setSelected] = useState<NodeId | null>(
    isNodeId(initial?.sel) ? initial.sel : null,
  )
  const rows = useMemo(() => rowsOf(data), [data])
  const [buildId, setBuildId] = useState<string | null>(initial?.build ?? null)
  const today = new Date().toISOString().slice(0, 10)
  const totals = proofRows(data)
  const writes = proofWrites(rows, today)

  useEffect(() => {
    if (buildId && rows.builds.some((build) => build.id === buildId)) return
    const stored = preview ? null : readStored()
    const next =
      (initial?.build && rows.builds.some((build) => build.id === initial.build) && initial.build) ||
      (stored && rows.builds.some((build) => build.id === stored) && stored) ||
      defaultBuildId(rows)
    if (next) setBuildId(next)
  }, [rows, buildId, initial?.build, preview])

  function pickBuild(id: string) {
    setBuildId(id)
    if (!preview) {
      try {
        localStorage.setItem(STORE, id)
      } catch {
        /* preview and private mode can refuse storage */
      }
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
        <div className="head-row">
          <svg width="24" height="24" viewBox="10 70 432 372" aria-hidden="true">
            <g fill="var(--bright)">
              <rect x="36" y="132" width="328" height="24" />
              <rect x="116" y="244" width="252" height="24" />
              <rect x="20" y="356" width="344" height="24" />
              <rect x="388" y="80" width="24" height="352" />
            </g>
            <rect x="368" y="224" width="64" height="64" fill="var(--signal)" />
          </svg>
          <h1>
            AI system map<span className="stop">.</span>
          </h1>
        </div>
        <p className="proof">
          7 databases · {totals.text} rows · {writes} writes in 30 days
        </p>
        <div className="toggles">
          <div className="toggle" role="tablist" aria-label="Map view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "trace"}
              className={view === "trace" ? "on" : ""}
              onClick={() => setView("trace")}
            >
              Build trace
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "system"}
              className={view === "system" ? "on" : ""}
              onClick={() => setView("system")}
            >
              System
            </button>
          </div>
          {view === "system" && (
            <div className="toggle" role="tablist" aria-label="Activity window">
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
          buildId={buildId}
          onBuild={pickBuild}
          onOpen={(id) => void openRow(id)}
        />
      ) : (
        <div className={`stage${selected ? " has-detail" : ""}`}>
          <MapView
            data={data}
            rows={rows}
            view="flow"
            activityWindow={window}
            today={today}
            selected={selected}
            onSelect={setSelected}
            onOpenBuild={() => {
              setView("trace")
              setSelected(null)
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
    return localStorage.getItem(STORE)
  } catch {
    return null
  }
}

function isNodeId(value: string | undefined): value is NodeId {
  return Boolean(value)
}
