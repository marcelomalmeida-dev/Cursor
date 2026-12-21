import { useMemo, useState } from "react"
import { NotionPage } from "@notionhq/custom-blocks/pages"
import { openPage } from "@notionhq/custom-blocks/navigation"
import { Detail } from "./Detail"
import { MapView, proofRows, proofWrites, type MapView as ViewId } from "./Map"
import type { ActivityWindow } from "./metrics"
import type { NodeId } from "./graph"
import { rowsOf, type SystemData } from "./useSystemData"

type Props = {
  theme: "light" | "dark"
  data: SystemData
  preview?: boolean
  initial?: {
    view?: ViewId
    sel?: string
    window?: ActivityWindow
  }
  onWindowChange?: (window: ActivityWindow) => void
}

const VIEWS: ViewId[] = ["flow", "relations"]
const WINDOWS: Array<{ id: ActivityWindow; label: string }> = [
  { id: "30", label: "30 days" },
  { id: "7", label: "7 days" },
  { id: "all", label: "All" },
]

export function App({ theme, data, preview = false, initial, onWindowChange }: Props) {
  const [view, setView] = useState<ViewId>(initial?.view === "relations" ? "relations" : "flow")
  const [window, setWindow] = useState<ActivityWindow>(initial?.window ?? "30")
  const [selected, setSelected] = useState<NodeId | null>(
    isNodeId(initial?.sel) ? initial.sel : null,
  )
  const rows = useMemo(() => rowsOf(data), [data])
  const today = new Date().toISOString().slice(0, 10)
  const totals = proofRows(data)
  const writes = proofWrites(rows, today)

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
    <main className="app nds" data-map-theme={theme}>
      <header className="head">
        <p className="sec-index">
          <span className="sec-bar" />
          <span className="kicker">AI SYSTEM</span>
        </p>
        <h1>How my AI system moves information</h1>
        <p className="proof mono">
          7 databases · 4 agents · {totals.text} rows · {writes} writes in 30 days
        </p>
        <div className="toggles">
          <div className="toggle" role="tablist" aria-label="Map view">
            {VIEWS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                className={view === id ? "on" : ""}
                onClick={() => setView(id)}
              >
                {id === "flow" ? "Flow" : "Relations"}
              </button>
            ))}
          </div>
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
        </div>
      </header>

      <div className={`stage${selected ? " has-detail" : ""}`}>
        <MapView
          data={data}
          rows={rows}
          view={view}
          activityWindow={window}
          today={today}
          selected={selected}
          onSelect={setSelected}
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
    </main>
  )
}

function isNodeId(value: string | undefined): value is NodeId {
  return Boolean(value)
}
