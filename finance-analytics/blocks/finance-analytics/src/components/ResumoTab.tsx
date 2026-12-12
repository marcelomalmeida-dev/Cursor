import { useState } from "react"
import { formatEuro, formatPercent, sum } from "../format"
import type { HorizonMonths, PeriodData, PeriodState } from "../types"
import { useHorizonData } from "../useHorizonData"
import { CategoryTiles } from "./CategoryTiles"
import { MonthChart } from "./MonthChart"

type Props = {
  data: PeriodData
  period: PeriodState
}

export function ResumoTab({ data, period }: Props) {
  const [horizon, setHorizon] = useState<HorizonMonths>(6)
  const trend = useHorizonData(period, horizon)

  const entradas = sum(data.entradas.map((r) => r.valor))
  const saidas = sum(data.gastos.map((r) => r.valor))
  const saldo = entradas - saidas
  const taxa = entradas > 0 ? saldo / entradas : Number.NaN

  if (data.status === "loading") {
    return <p className="status-line">A carregar resumo…</p>
  }

  return (
    <div className="resumo">
      <div className="sec-index">
        <span className="sec-bar" aria-hidden />
        <span>01 · Período</span>
      </div>

      <div className="kpi-grid">
        <div className="kpi kpi-lg">
          <span className="kpi-label">Entradas</span>
          <span className="kpi-value in">{formatEuro(entradas)}</span>
          <span className="kpi-sub">{data.entradas.length} movimentos</span>
        </div>
        <div className="kpi kpi-lg">
          <span className="kpi-label">Saídas</span>
          <span className="kpi-value out">{formatEuro(saidas)}</span>
          <span className="kpi-sub">{data.gastos.length} movimentos</span>
        </div>
        <div className="kpi kpi-lg">
          <span className="kpi-label">Saldo do período</span>
          <span className={`kpi-value ${saldo >= 0 ? "in" : "out"}`}>
            {formatEuro(saldo)}
          </span>
          <span className="kpi-sub">entradas − saídas</span>
        </div>
        <div className="kpi kpi-lg">
          <span className="kpi-label">Taxa de poupança</span>
          <span className="kpi-value">{formatPercent(taxa)}</span>
          <span className="kpi-sub">saldo / entradas</span>
        </div>
      </div>

      <CategoryTiles gastos={data.gastos} />

      <MonthChart
        months={trend.months}
        horizon={horizon}
        onHorizon={setHorizon}
        status={trend.status}
      />

      {data.status === "partial" || data.hasMore || trend.status === "partial" ? (
        <p className="warn">
          Alguns dados podem estar incompletos
          {data.hasMore || trend.hasMore
            ? " (limite de 999 linhas por consulta)"
            : ""}
          .
          {data.errorMessage || trend.errorMessage
            ? ` ${data.errorMessage || trend.errorMessage}`
            : ""}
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
