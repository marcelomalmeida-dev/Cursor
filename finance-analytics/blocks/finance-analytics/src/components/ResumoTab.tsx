import { useMemo } from "react"
import { resolveRange } from "../period"
import { monthCountInRange } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import { useCategoryGoals } from "../useCategoryGoals"
import { BudgetTiles } from "./BudgetTiles"
import { EntradasTiles } from "./EntradasTiles"
import { MonthSpotCard } from "./MonthSpotCard"
import { TrendChart } from "./TrendChart"

type Props = {
  data: PeriodData
  period: PeriodState
}

export function ResumoTab({ data, period }: Props) {
  const goals = useCategoryGoals()
  const monthCount = useMemo(
    () => monthCountInRange(resolveRange(period)),
    [period],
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
      />

      <section className="bsec">
        <header className="bsec-head">
          <div className="sec-index">
            <span className="sec-bar" aria-hidden />
            <span>01</span>
          </div>
          <div>
            <h2>Orçamento</h2>
            <p className="bsec-note">Categorias por % do objetivo.</p>
          </div>
        </header>
        <BudgetTiles
          gastos={data.gastos}
          goalsByName={goals.byName}
          monthCount={monthCount}
        />
      </section>

      <section className="bsec">
        <header className="bsec-head">
          <div className="sec-index">
            <span className="sec-bar" aria-hidden />
            <span>02</span>
          </div>
          <div>
            <h2>Entradas</h2>
            <p className="bsec-note">De onde veio o dinheiro este mês.</p>
          </div>
        </header>
        <EntradasTiles entradas={data.entradas} period={period} />
      </section>

      <TrendChart
        period={period}
        gastos={data.gastos}
        entradas={data.entradas}
        sectionIndex="03"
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
