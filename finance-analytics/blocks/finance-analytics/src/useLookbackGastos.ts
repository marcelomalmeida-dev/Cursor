import { useEffect, useRef, useState } from "react"
import {
  NotionDataSource,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import { priorClosedMonths } from "./autoBudget"
import { resolveRange, ymd } from "./period"
import type { MoneyRow, PeriodState } from "./types"

const GASTOS = NotionDataSource.fromKey("gastos")
const ROW_LIMIT = 999

function onceRange(start: string, endExclusive: string): Promise<MoneyRow[]> {
  const query = GASTOS.createQuery({
    filter: {
      and: [
        { key: "data", date: { onOrAfter: start } },
        { key: "data", date: { before: endExclusive } },
      ],
    },
  })
  return new Promise((resolve) => {
    let settled = false
    const finish = (snap: DataSourceQuerySnapshot) => {
      if (settled) return
      if (snap.status === "loading") return
      settled = true
      unsubscribe()
      if (snap.error) {
        resolve([])
        return
      }
      const rows: MoneyRow[] = []
      for (const item of snap.items) {
        const dateProp = item.data.getPropertyByKey("data")
        const date =
          dateProp?.type === "date" ? dateProp.date?.start?.slice(0, 10) : null
        const valorProp = item.data.getPropertyByKey("valor")
        const valor =
          valorProp?.type === "number" && typeof valorProp.number === "number"
            ? valorProp.number
            : null
        if (!date || valor == null) continue
        const cat = item.data.getPropertyByKey("categoria")
        const label =
          cat?.type === "select" && cat.select?.name
            ? cat.select.name
            : "Sem etiqueta"
        rows.push({
          id: item.page.target.pageId,
          date,
          valor,
          label,
        })
      }
      resolve(rows)
    }
    const unsubscribe = query.subscribe({
      limit: ROW_LIMIT,
      onSnapshot: finish,
    })
    window.setTimeout(() => {
      if (settled) return
      settled = true
      unsubscribe()
      resolve([])
    }, 8000)
  })
}

/** Gastos from the 12 closed months before the period (for autoBudget). */
export function useLookbackGastos(period: PeriodState): MoneyRow[] {
  const [rows, setRows] = useState<MoneyRow[]>([])
  const gen = useRef(0)

  useEffect(() => {
    const my = ++gen.current
    const range = resolveRange(period)
    const firstKey = range.start.slice(0, 7)
    const priors = priorClosedMonths(firstKey, 12)
    if (priors.length === 0) {
      setRows([])
      return
    }
    const start = `${priors[0]}-01`
    const [ey, em] = firstKey.split("-").map(Number)
    const endExclusive = ymd(ey, em, 1)
    void onceRange(start, endExclusive).then((r) => {
      if (gen.current !== my) return
      setRows(r)
    })
  }, [period])

  return rows
}
