import { useEffect, useMemo, useState } from "react"
import { getInstance } from "@notionhq/custom-blocks"
import {
  useContrastMode,
  useTheme,
} from "@notionhq/custom-blocks/react"
import { FilterBar } from "./components/FilterBar"
import { ResumoTab } from "./components/ResumoTab"
import { saldoClass, taxaClass } from "./colors"
import {
  defaultPeriod,
  loadPersisted,
  persistState,
} from "./period"
import { formatEuro, formatPercent, sum } from "./format"
import type { PeriodState } from "./types"
import { usePeriodData } from "./usePeriodData"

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
  const contrast = useContrastMode()
  const pageKey = useMemo(() => storagePageKey(), [])
  const [period, setPeriod] = useState<PeriodState>(() => {
    const saved = loadPersisted(pageKey)
    return saved?.period ?? defaultPeriod()
  })

  const data = usePeriodData(period)

  const entradas = sum(data.entradas.map((r) => r.valor))
  const saidas = sum(data.gastos.map((r) => r.valor))
  const saldo = entradas - saidas
  const taxa = entradas > 0 ? saldo / entradas : Number.NaN

  useEffect(() => {
    persistState(pageKey, period, "resumo")
  }, [pageKey, period])

  useEffect(() => {
    document.documentElement.style.colorScheme = theme
  }, [theme])

  return (
    <main
      className="app nds"
      data-fa-theme={theme}
      data-display-mode={theme}
      data-contrast-mode={contrast}
    >
      <div className="shell">
        <aside className="rail">
          <p className="rail-kicker mono">Finanças</p>

          <FilterBar period={period} onChange={setPeriod} />

          <div className="rail-kpis">
            <div>
              <span>Entradas</span>
              <span className="mono good-text">{formatEuro(entradas)}</span>
            </div>
            <div>
              <span>Saídas</span>
              <span className="mono data-text">{formatEuro(saidas)}</span>
            </div>
            <div>
              <span>Saldo</span>
              <span className={`mono ${saldoClass(saldo)}`}>
                {formatEuro(saldo)}
              </span>
            </div>
            <div>
              <span>Poupança</span>
              <span className={`mono ${taxaClass(taxa)}`}>
                {formatPercent(taxa)}
              </span>
            </div>
          </div>
        </aside>

        <div className="main">
          <ResumoTab data={data} period={period} onPeriodChange={setPeriod} />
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
