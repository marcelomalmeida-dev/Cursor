import { useEffect, useMemo, useState } from "react"
import { getInstance } from "@notionhq/custom-blocks"
import { FilterBar } from "./components/FilterBar"
import { TabNav } from "./components/TabNav"
import { ResumoTab } from "./components/ResumoTab"
import { CategoriasTab } from "./components/CategoriasTab"
import { StubTab } from "./components/StubTab"
import {
  defaultPeriod,
  loadPersisted,
  persistState,
  rangeLabel,
  resolveRange,
} from "./period"
import type { PeriodState, TabId } from "./types"
import { usePeriodData } from "./usePeriodData"

const TABS: TabId[] = [
  "resumo",
  "categorias",
  "investimentos",
  "contas",
  "objectivos",
]

function isTab(value: string): value is TabId {
  return (TABS as string[]).includes(value)
}

function storagePageKey(): string {
  try {
    const instance = getInstance()
    if (instance.type === "view") return `view:${instance.viewId}`
    return `block:${instance.blockId}`
  } catch {
    return "local"
  }
}

export function App() {
  const pageKey = useMemo(() => storagePageKey(), [])
  const [period, setPeriod] = useState<PeriodState>(() => {
    const saved = loadPersisted(pageKey)
    return saved?.period ?? defaultPeriod()
  })
  const [tab, setTab] = useState<TabId>(() => {
    const saved = loadPersisted(pageKey)
    return saved?.tab && isTab(saved.tab) ? saved.tab : "resumo"
  })

  const data = usePeriodData(period)
  const range = resolveRange(period)
  const label = rangeLabel(period, range)

  useEffect(() => {
    persistState(pageKey, period, tab)
  }, [pageKey, period, tab])

  return (
    <main className="app">
      <header className="app-header">
        <p className="sec-index header-kicker">
          <span className="sec-bar" aria-hidden />
          <span>Finanças</span>
        </p>
        <h1>
          Analytics<span className="signal-dot">.</span>
        </h1>
        <p className="lede">{label}</p>
      </header>

      <FilterBar period={period} onChange={setPeriod} />

      <div className="folder-shell">
        <TabNav tab={tab} onChange={setTab} />
        <div className="folder-panel">
          {tab === "resumo" ? (
            <ResumoTab data={data} period={period} />
          ) : null}
          {tab === "categorias" ? (
            <CategoriasTab data={data} period={period} />
          ) : null}
          {tab === "investimentos" ? <StubTab title="Investimentos" /> : null}
          {tab === "contas" ? <StubTab title="Contas" /> : null}
          {tab === "objectivos" ? <StubTab title="Objectivos" /> : null}
        </div>
      </div>

      {data.status === "loading" && data.chunkCount > 0 ? (
        <p className="progress muted mono">
          Consultas {data.chunksDone}/{data.chunkCount}
        </p>
      ) : null}
    </main>
  )
}
