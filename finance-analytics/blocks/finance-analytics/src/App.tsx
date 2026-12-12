import { useEffect, useMemo, useState } from "react"
import { getInstance } from "@notionhq/custom-blocks"
import {
  useContrastMode,
  useTheme,
} from "@notionhq/custom-blocks/react"
import { FilterBar } from "./components/FilterBar"
import { ResumoTab } from "./components/ResumoTab"
import { ContasTab } from "./components/ContasTab"
import { InvestimentosTab } from "./components/InvestimentosTab"
import { JurosTab } from "./components/JurosTab"
import { ObjetivosTab } from "./components/ObjetivosTab"
import { SubscricoesTab } from "./components/SubscricoesTab"
import { VIEWS, type ViewId } from "./components/tabParts"
import { todayYmd } from "./expense"
import { saldoClass, taxaClass } from "./colors"
import {
  defaultPeriod,
  loadPersisted,
  monthChunks,
  persistState,
  rangeLabel,
  resolveRange,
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

  const [view, setView] = useState<ViewId>(() => {
    const saved = loadPersisted(pageKey)?.tab
    return VIEWS.some((v) => v.id === saved) ? (saved as ViewId) : "resumo"
  })

  const data = usePeriodData(period)
  const range = useMemo(() => resolveRange(period), [period])
  const periodLabel = rangeLabel(period, range)
  const monthKeys = useMemo(
    () => monthChunks(range).map((r) => r.start.slice(0, 7)),
    [range],
  )
  const today = todayYmd()
  const todayKey = today.slice(0, 7)
  const usesPeriod = VIEWS.find((v) => v.id === view)?.usesPeriod ?? true

  const entradas = sum(data.entradas.map((r) => r.valor))
  const saidas = sum(data.gastos.map((r) => r.valor))
  const saldo = entradas - saidas
  const taxa = entradas > 0 ? saldo / entradas : Number.NaN

  useEffect(() => {
    persistState(pageKey, period, view)
  }, [pageKey, period, view])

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

          <nav className="rail-group" aria-label="Vistas">
            <div className="kind-filter view-nav" role="tablist" aria-label="Vista">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={view === v.id}
                  className={view === v.id ? "kind active" : "kind"}
                  onClick={() => setView(v.id)}
                >
                  <span>{v.label}</span>
                </button>
              ))}
            </div>
          </nav>

          <div className={usesPeriod ? "rail-period" : "rail-period is-idle"}>
            <FilterBar period={period} onChange={setPeriod} />
            {!usesPeriod ? (
              <p className="rail-hint muted">Esta vista não depende do período.</p>
            ) : null}
          </div>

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
          {view === "resumo" ? <ResumoTab data={data} period={period} /> : null}
          {view === "investimentos" ? <InvestimentosTab todayKey={todayKey} /> : null}
          {view === "juros" ? (
            <JurosTab range={range} todayKey={todayKey} periodLabel={periodLabel} />
          ) : null}
          {view === "contas" ? (
            <ContasTab gastos={data.gastos} todayKey={todayKey} periodLabel={periodLabel} />
          ) : null}
          {view === "objetivos" ? (
            <ObjetivosTab
              monthKeys={monthKeys}
              gastos={data.gastos}
              entradas={data.entradas}
              periodLabel={periodLabel}
            />
          ) : null}
          {view === "subscricoes" ? <SubscricoesTab today={today} /> : null}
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
