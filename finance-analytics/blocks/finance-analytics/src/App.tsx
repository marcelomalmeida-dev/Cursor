import { useEffect, useMemo, useState } from "react"
import { getInstance } from "@notionhq/custom-blocks"
import {
  useContrastMode,
  useTheme,
} from "@notionhq/custom-blocks/react"
import { FilterBar } from "./components/FilterBar"
import { shiftPeriod } from "./components/PeriodPicker"
import { ResumoTab } from "./components/ResumoTab"
import { ContasTab } from "./components/ContasTab"
import { InvestimentosTab } from "./components/InvestimentosTab"
import { SubscricoesTab } from "./components/SubscricoesTab"
import { VIEWS, type ViewId } from "./components/tabParts"
import { todayYmd } from "./expense"
import { saldoClass, taxaClass } from "./colors"
import {
  defaultPeriod,
  loadPersisted,
  MONTHS_PT_SHORT,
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
  const prevLabel = useMemo(() => {
    if (period.mode === "custom") return "o período anterior"
    const p = shiftPeriod(period, -1)
    if (p.mode === "month") return `${MONTHS_PT_SHORT[p.month - 1]} ${String(p.year).slice(2)}`
    return rangeLabel(p, resolveRange(p))
  }, [period])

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

          <div className="rail-period">
            <FilterBar period={period} onChange={setPeriod} />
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
          {view === "investimentos" ? (
            <InvestimentosTab
              range={range}
              monthKeys={monthKeys}
              today={today}
              periodLabel={periodLabel}
              prevLabel={prevLabel}
            />
          ) : null}
          {view === "contas" ? (
            <ContasTab
              range={range}
              today={today}
              periodLabel={periodLabel}
              prevLabel={prevLabel}
              gastos={data.gastos}
            />
          ) : null}
          {view === "subscricoes" ? (
            <SubscricoesTab
              range={range}
              today={today}
              periodLabel={periodLabel}
              prevLabel={prevLabel}
              gastos={data.gastos}
              gastosReady={data.status !== "loading"}
            />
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
