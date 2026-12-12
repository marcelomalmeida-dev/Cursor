import { useMemo } from "react"
import { resolveRange } from "../period"
import { monthCountInRange } from "../trend"
import type { PeriodData, PeriodState } from "../types"
import { useCategoryGoals } from "../useCategoryGoals"
import { BudgetRows } from "./BudgetRows"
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
        <BudgetRows
          gastos={data.gastos}
          goalsByName={goals.byName}
          monthCount={monthCount}
        />
      </section>

      <TrendChart
        period={period}
        gastos={data.gastos}
        entradas={data.entradas}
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
