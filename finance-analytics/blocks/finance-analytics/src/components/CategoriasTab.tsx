import { aggregateByLabel } from "../usePeriodData"
import type { PeriodData } from "../types"
import { RankedBars } from "./RankedBars"

type Props = {
  data: PeriodData
}

export function CategoriasTab({ data }: Props) {
  if (data.status === "loading") {
    return <p className="status-line">A carregar categorias…</p>
  }

  const saidas = aggregateByLabel(data.gastos)
  const entradas = aggregateByLabel(data.entradas)

  return (
    <div className="categorias">
      <RankedBars
        title="Saídas por categoria"
        buckets={saidas}
        emptyLabel="Sem saídas neste período."
      />
      <RankedBars
        title="Entradas por fonte"
        buckets={entradas}
        emptyLabel="Sem entradas neste período."
      />
      {data.status === "partial" || data.hasMore ? (
        <p className="warn">
          Totais podem estar incompletos para este intervalo.
        </p>
      ) : null}
    </div>
  )
}
