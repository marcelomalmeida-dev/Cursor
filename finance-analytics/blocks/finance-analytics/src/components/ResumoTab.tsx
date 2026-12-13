import { useCallback, useMemo, useState, type KeyboardEvent } from "react"
import type { NotionPage } from "@notionhq/custom-blocks/pages"
import {
  resolveMonthBudget,
  unbudgetedCategoryAvgs,
} from "../autoBudget"
import { monthChunks, resolveRange, todayParts, ymd } from "../period"
import { monthCountInRange } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import {
  useCategoryGoals,
  type CategoryGoalRow,
} from "../useCategoryGoals"
import { useLookbackGastos } from "../useLookbackGastos"
import { useMonthBudgets } from "../useMonthBudgets"
import { BudgetTiles } from "./BudgetTiles"
import { CategoriasTable } from "./CategoriasTable"
import { EntradasTiles } from "./EntradasTiles"
import { MonthSpotCard } from "./MonthSpotCard"
import { MonthTiles } from "./MonthTiles"
import { TrendChart } from "./TrendChart"

type Props = {
  data: PeriodData
  period: PeriodState
}

type CatView = "cards" | "table"

function loadCatView(): CatView {
  try {
    const v = localStorage.getItem("fa:cat-view")
    return v === "table" ? "table" : "cards"
  } catch {
    return "cards"
  }
}

const VIEW_OPTIONS: { id: CatView; label: string }[] = [
  { id: "cards", label: "Cartões" },
  { id: "table", label: "Tabela" },
]

function ViewIcon({ id }: { id: CatView }) {
  return id === "cards" ? (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <rect x="1.5" y="1.5" width="4.5" height="4.5" rx="1" />
      <rect x="8" y="1.5" width="4.5" height="4.5" rx="1" />
      <rect x="1.5" y="8" width="4.5" height="4.5" rx="1" />
      <rect x="8" y="8" width="4.5" height="4.5" rx="1" />
    </svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path d="M1.5 3.5h11M1.5 7h11M1.5 10.5h11" />
    </svg>
  )
}

function ViewSwitch({
  value,
  onChange,
}: {
  value: CatView
  onChange: (v: CatView) => void
}) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const i = VIEW_OPTIONS.findIndex((o) => o.id === value)
    const next =
      VIEW_OPTIONS[(i + (e.key === "ArrowRight" ? 1 : -1) + VIEW_OPTIONS.length) % VIEW_OPTIONS.length]
    onChange(next.id)
    const el = (e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>(
      `[data-view="${next.id}"]`,
    )
    el?.focus()
  }
  return (
    <div
      className="seg-switch"
      role="radiogroup"
      aria-label="Ver categorias como"
      onKeyDown={onKey}
    >
      {VIEW_OPTIONS.map((o) => {
        const active = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            data-view={o.id}
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            className={active ? "seg-opt active" : "seg-opt"}
            onClick={() => onChange(o.id)}
          >
            <ViewIcon id={o.id} />
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function ResumoTab({ data, period }: Props) {
  const goals = useCategoryGoals()
  const months = useMonthBudgets()
  const lookback = useLookbackGastos(period)
  const range = resolveRange(period)
  const chunks = useMemo(() => monthChunks(range), [range])
  const monthCount = useMemo(() => monthCountInRange(range), [range])
  const multi = period.mode !== "month" && chunks.length > 1
  const [catView, setCatView] = useState<CatView>(loadCatView)

  const gastosForBudget = useMemo(
    () => [...lookback.rows, ...data.gastos],
    [lookback.rows, data.gastos],
  )

  const contaInfo = useMemo(() => {
    const counts = new Map<string, number>()
    const recentByCat = new Map<string, Map<string, number>>()
    const t = todayParts()
    const cutoff = ymd(t.month <= 3 ? t.year - 1 : t.year, ((t.month + 8) % 12) + 1, 1)
    for (const r of gastosForBudget) {
      if (!r.conta) continue
      counts.set(r.conta, (counts.get(r.conta) ?? 0) + 1)
      if (r.date >= cutoff) {
        const m = recentByCat.get(r.label) ?? new Map<string, number>()
        m.set(r.conta, (m.get(r.conta) ?? 0) + 1)
        recentByCat.set(r.label, m)
      }
    }
    const options = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k)
    const usual = new Map<string, string>()
    for (const [cat, m] of recentByCat) {
      const top = [...m.entries()].sort((a, b) => b[1] - a[1])[0]
      if (top) usual.set(cat, top[0])
    }
    return { options, usual }
  }, [gastosForBudget])

  const budgetInfo = useMemo(() => {
    let budget = 0
    const budgetsByKey = new Map<string, number>()
    for (const c of chunks) {
      const key = c.start.slice(0, 7)
      const resolved = resolveMonthBudget(
        key,
        goals.byName,
        gastosForBudget,
        months.byKey.get(key),
      )
      budget += resolved.budget
      budgetsByKey.set(key, resolved.budget)
    }
    return { budget, budgetsByKey }
  }, [chunks, goals.byName, gastosForBudget, months.byKey])

  const unbudgetedAvgByName = useMemo(() => {
    const key = chunks[0]?.start.slice(0, 7) ?? range.start.slice(0, 7)
    const cats = unbudgetedCategoryAvgs(key, goals.byName, gastosForBudget)
    const map = new Map<string, number>()
    for (const c of cats) map.set(c.name, c.avg)
    return map
  }, [chunks, range.start, goals.byName, gastosForBudget])

  const setView = (v: CatView) => {
    setCatView(v)
    try {
      localStorage.setItem("fa:cat-view", v)
    } catch {
      /* ignore */
    }
  }

  const onGoalCommit = useCallback(
    async (row: CategoryGoalRow, next: number | null) => {
      const prev = row.objectivoMensal
      goals.updateLocal(row.name, next)
      const update = await row.page.updateByKey({
        properties: {
          objectivoMensal: { type: "number", number: next },
        },
      })
      if (update.status === "error") {
        goals.updateLocal(row.name, prev)
        if (update.error.code === "permission_denied") {
          goals.setCanEdit(false)
          return "Sem permissão para editar"
        }
        return update.error.message || "Erro ao gravar"
      }
      return null
    },
    [goals],
  )

  const onMonthBudgetCommit = useCallback(
    async (key: string, page: NotionPage | null, next: number | null) => {
      if (!page) return "Sem linha deste mês na DB Meses"
      const prev = months.byKey.get(key) ?? null
      months.updateLocal(key, next)
      const update = await page.updateByKey({
        properties: {
          orcamento: { type: "number", number: next },
        },
      })
      if (update.status === "error") {
        months.updateLocal(key, prev)
        if (update.error.code === "permission_denied") {
          months.setCanEdit(false)
          return "Sem permissão para editar"
        }
        return update.error.message || "Erro ao gravar"
      }
      return null
    },
    [months],
  )

  if (data.status === "loading") {
    return <p className="status-line">A carregar resumo…</p>
  }

  return (
    <div className="resumo">
      <MonthSpotCard
        period={period}
        gastos={data.gastos}
        entradas={data.entradas}
        goalsByName={goals.byName}
        goalRows={goals.rows}
        canEditGoals={goals.canEdit}
        onGoalCommit={onGoalCommit}
        monthBudgetsByKey={months.byKey}
        monthBudgetRows={months.rows}
        canEditMonthBudget={months.canEdit}
        onMonthBudgetCommit={onMonthBudgetCommit}
        gastosForBudget={gastosForBudget}
        lookbackStatus={lookback.status}
      />

      {multi ? (
        <section className="bsec">
          <header className="bsec-head">
            <div className="sec-index">
              <span className="sec-bar" aria-hidden />
              <span>01</span>
            </div>
            <div>
              <h2>Meses</h2>
              <p className="bsec-note">Saldo e orçamento por mês.</p>
            </div>
          </header>
          <MonthTiles
            period={period}
            gastos={data.gastos}
            entradas={data.entradas}
            goalsByName={goals.byName}
            monthBudgetsByKey={months.byKey}
            gastosForBudget={gastosForBudget}
          />
        </section>
      ) : null}

      <section className="bsec">
        <header className="bsec-head">
          <div className="sec-index">
            <span className="sec-bar" aria-hidden />
            <span>{multi ? "02" : "01"}</span>
          </div>
          <div className="bsec-head-main">
            <h2>{multi ? "Orçamento por categoria" : "Orçamento"}</h2>
            <p className="bsec-note">
              {multi
                ? "Objetivo × meses do período."
                : "Categorias por % do objetivo."}
            </p>
          </div>
          <ViewSwitch value={catView} onChange={setView} />
        </header>
        {catView === "cards" ? (
          <BudgetTiles
            gastos={data.gastos}
            goalsByName={goals.byName}
            goalRows={goals.rows}
            canEditGoals={goals.canEdit}
            onGoalCommit={onGoalCommit}
            monthCount={monthCount}
            period={period}
            multiMonth={multi}
            unbudgetedAvgByName={unbudgetedAvgByName}
            monthPagesByKey={months.rows}
            contaOptions={contaInfo.options}
            usualContaByCategory={contaInfo.usual}
          />
        ) : (
          <CategoriasTable
            data={data}
            goalsByName={goals.byName}
            monthCount={monthCount}
          />
        )}
      </section>

      <section className="bsec">
        <header className="bsec-head">
          <div className="sec-index">
            <span className="sec-bar" aria-hidden />
            <span>{multi ? "03" : "02"}</span>
          </div>
          <div>
            <h2>{multi ? "Entradas por fonte" : "Entradas"}</h2>
            <p className="bsec-note">
              {multi
                ? "De onde veio o dinheiro neste período."
                : "De onde veio o dinheiro este mês."}
            </p>
          </div>
        </header>
        <EntradasTiles entradas={data.entradas} period={period} />
      </section>

      <TrendChart
        period={period}
        gastos={data.gastos}
        entradas={data.entradas}
        budget={budgetInfo.budget}
        gastosForPace={gastosForBudget}
        budgetsByKey={budgetInfo.budgetsByKey}
        sectionIndex={multi ? "04" : "03"}
      />

      {data.status === "partial" || data.hasMore ? (
        <p className="warn">
          Alguns meses não carregaram por completo. Recarrega a página.
          {data.errorMessage ? ` (${data.errorMessage})` : ""}
        </p>
      ) : null}
      {data.status === "error" ? (
        <p className="warn">
          Não foi possível carregar o período.
          {data.errorMessage ? ` ${data.errorMessage}` : ""}
        </p>
      ) : null}
    </div>
  )
}
