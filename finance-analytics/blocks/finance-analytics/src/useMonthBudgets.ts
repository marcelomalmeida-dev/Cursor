import { useCallback, useEffect, useRef, useState } from "react"
import type { NotionDate } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import type { NotionPage } from "@notionhq/custom-blocks/pages"

const MESES = NotionDataSource.fromKey("meses")
const ROW_LIMIT = 200

export type MonthBudgetRow = {
  key: string
  orcamento: number | null
  page: NotionPage
}

function parseDate(value: NotionDate | null | undefined): string | null {
  return value?.start?.slice(0, 10) ?? null
}

function onceAll(): Promise<DataSourceQuerySnapshot> {
  const query = MESES.createQuery({})
  return new Promise((resolve) => {
    let settled = false
    const finish = (snap: DataSourceQuerySnapshot) => {
      if (settled) return
      if (snap.status === "loading") return
      settled = true
      unsubscribe()
      resolve(snap)
    }
    const unsubscribe = query.subscribe({
      limit: ROW_LIMIT,
      onSnapshot: finish,
    })
    window.setTimeout(() => {
      if (settled) return
      settled = true
      unsubscribe()
      resolve({
        status: "error",
        items: [],
        hasMore: false,
        error: {
          code: "server_query_failed",
          message: "Orçamentos mensais indisponíveis.",
          isRetryable: true,
        },
      } as unknown as DataSourceQuerySnapshot)
    }, 8000)
  })
}

/** Map YYYY-MM → Orçamento from DB Meses (via Data property). */
export function useMonthBudgets(): {
  byKey: Map<string, number | null>
  rows: Map<string, MonthBudgetRow>
  status: "loading" | "ready" | "error"
  canEdit: boolean
  setCanEdit: (v: boolean) => void
  refresh: () => void
  updateLocal: (key: string, value: number | null) => void
} {
  const [byKey, setByKey] = useState<Map<string, number | null>>(() => new Map())
  const [rows, setRows] = useState<Map<string, MonthBudgetRow>>(() => new Map())
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [canEdit, setCanEdit] = useState(true)
  const [tick, setTick] = useState(0)
  const gen = useRef(0)

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  const updateLocal = useCallback((key: string, value: number | null) => {
    setByKey((prev) => {
      const next = new Map(prev)
      next.set(key, value)
      return next
    })
    setRows((prev) => {
      const cur = prev.get(key)
      if (!cur) return prev
      const next = new Map(prev)
      next.set(key, { ...cur, orcamento: value })
      return next
    })
  }, [])

  useEffect(() => {
    const my = ++gen.current
    setStatus("loading")
    onceAll()
      .then((snap) => {
        if (gen.current !== my) return
        if (snap.error) {
          setStatus("error")
          return
        }
        const map = new Map<string, number | null>()
        const rowMap = new Map<string, MonthBudgetRow>()
        for (const item of snap.items) {
          const dateProp = item.data.getPropertyByKey("data")
          const date = parseDate(
            dateProp?.type === "date" ? dateProp.date : null,
          )
          if (!date) continue
          const key = date.slice(0, 7)
          const orc = item.data.getPropertyByKey("orcamento")
          const value =
            orc?.type === "number" && typeof orc.number === "number"
              ? orc.number
              : null
          map.set(key, value)
          rowMap.set(key, { key, orcamento: value, page: item.page })
        }
        setByKey(map)
        setRows(rowMap)
        setStatus("ready")
      })
      .catch(() => {
        if (gen.current !== my) return
        setStatus("error")
      })
  }, [tick])

  return {
    byKey,
    rows,
    status,
    canEdit,
    setCanEdit,
    refresh,
    updateLocal,
  }
}
