import { useMemo } from "react"
import { monthChunks, resolveRange } from "../period"
import { monthCountInRange, sumMonthlyGoals } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import { useCategoryGoals } from "../useCategoryGoals"
import { BudgetTiles } from "./BudgetTiles"
import { EntradasTiles } from "./EntradasTiles"
import { MonthSpotCard } from "./MonthSpotCard"
import { MonthTiles } from "./MonthTiles"
import { TrendChart } from "./TrendChart"

type Props = {
  data: PeriodData
  period: PeriodState
}

export function ResumoTab({ data, period }: Props) {
  const goals = useCategoryGoals()
  const range = resolveRange(period)
  const monthCount = useMemo(() => monthCountInRange(range), [range])
  const multi = period.mode !== "month" && monthChunks(range).length > 1
  const budgetMonthly = useMemo(
    () => sumMonthlyGoals(goals.byName),
    [goals.byName],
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
        budgetMonthly={budgetMonthly}
        goalsByName={goals.byName}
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
              <p className="bsec-note">Saldo e poupança por mês.</p>
            </div>
          </header>
          <MonthTiles
            period={period}
            gastos={data.gastos}
            entradas={data.entradas}
            goalsByName={goals.byName}
          />
        </section>
      ) : null}

      <section className="bsec">
        <header className="bsec-head">
          <div className="sec-index">
            <span className="sec-bar" aria-hidden />
            <span>{multi ? "02" : "01"}</span>
          </div>
          <div>
            <h2>{multi ? "Orçamento por categoria" : "Orçamento"}</h2>
            <p className="bsec-note">
              {multi
                ? "Objetivo × meses do período."
                : "Categorias por % do objetivo."}
            </p>
          </div>
        </header>
        <BudgetTiles
          gastos={data.gastos}
          goalsByName={goals.byName}
          monthCount={monthCount}
          period={period}
          multiMonth={multi}
        />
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
        budgetMonthly={budgetMonthly}
        goalsByName={goals.byName}
        sectionIndex={multi ? "04" : "03"}
      />

      {data.status === "partial" || data.hasMore ? (
        <p className="warn">
          Alguns dados podem estar incompletos
          {data.hasMore ? " (limite de 999 linhas por consulta)" : ""}.
          {data.errorMessage ? ` ${data.errorMessage}` : ""}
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
