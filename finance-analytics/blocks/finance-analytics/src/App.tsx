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

  useEffect(() => {
    persistState(pageKey, period, tab)
  }, [pageKey, period, tab])

  return (
    <main className="app">
      <header className="app-header">
        <h1>Finanças</h1>
        <p className="lede">
          Filtro de período partilhado · {range.start} → {range.endExclusive}
        </p>
      </header>

      <FilterBar period={period} onChange={setPeriod} />
      <TabNav tab={tab} onChange={setTab} />

      <div className="tab-body">
        {tab === "resumo" ? <ResumoTab data={data} /> : null}
        {tab === "categorias" ? <CategoriasTab data={data} /> : null}
        {tab === "investimentos" ? <StubTab title="Investimentos" /> : null}
        {tab === "contas" ? <StubTab title="Contas" /> : null}
        {tab === "objectivos" ? <StubTab title="Objectivos" /> : null}
      </div>

      {data.status === "loading" && data.chunkCount > 0 ? (
        <p className="progress muted">
          Consultas {data.chunksDone}/{data.chunkCount}
        </p>
      ) : null}
    </main>
  )
}
