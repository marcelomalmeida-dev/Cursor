import { useEffect, useMemo, useState } from "react"
import { getInstance } from "@notionhq/custom-blocks"
import { useTheme } from "@notionhq/custom-blocks/react"
import { FilterBar } from "./components/FilterBar"
import { TabNav } from "./components/TabNav"
import { ResumoTab } from "./components/ResumoTab"
import { CategoriasTab } from "./components/CategoriasTab"
import { saldoClass, taxaClass } from "./colors"
import {
  defaultPeriod,
  loadPersisted,
  persistState,
} from "./period"
import { formatEuro, formatPercent, sum } from "./format"
import type { PeriodState, TabId } from "./types"
import { usePeriodData } from "./usePeriodData"
import { aggregateByLabel } from "./usePeriodData"

const TABS: TabId[] = ["resumo", "categorias"]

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
  const theme = useTheme()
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
  const categoryCount = useMemo(
    () => aggregateByLabel(data.gastos).length,
    [data.gastos],
  )

  const entradas = sum(data.entradas.map((r) => r.valor))
  const saidas = sum(data.gastos.map((r) => r.valor))
  const saldo = entradas - saidas
  const taxa = entradas > 0 ? saldo / entradas : Number.NaN

  useEffect(() => {
    persistState(pageKey, period, tab)
  }, [pageKey, period, tab])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme
  }, [theme])

  return (
    <main className="app" data-theme={theme}>
      <div className="shell">
        <aside className="rail">
          <p className="rail-kicker mono">Finanças</p>

          <FilterBar period={period} onChange={setPeriod} />

          <div className="rail-hairline" aria-hidden />

          <TabNav
            tab={tab}
            onChange={setTab}
            categoryCount={categoryCount}
          />

          <div className="rail-kpis mono">
            <div>
              <span>Entradas</span>
              <span className="good-text">{formatEuro(entradas)}</span>
            </div>
            <div>
              <span>Saídas</span>
              <span className="data-text">{formatEuro(saidas)}</span>
            </div>
            <div>
              <span>Saldo</span>
              <span className={saldoClass(saldo)}>{formatEuro(saldo)}</span>
            </div>
            <div>
              <span>Poupança</span>
              <span className={taxaClass(taxa)}>{formatPercent(taxa)}</span>
            </div>
          </div>
        </aside>

        <div className="main">
          {tab === "resumo" ? (
            <ResumoTab data={data} period={period} />
          ) : null}
          {tab === "categorias" ? (
            <CategoriasTab data={data} period={period} />
          ) : null}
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
