import { useEffect, useMemo, useRef, useState } from "react"
import {
  NotionDataSource,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import {
  addMonths,
  horizonAnchor,
  monthChunks,
  monthKey,
  monthLabel,
  trailingHorizonRange,
} from "./period"
import type {
  DateRange,
  HorizonMonths,
  LoadStatus,
  MonthBucket,
  MoneyRow,
  PeriodState,
} from "./types"

const GASTOS = NotionDataSource.fromKey("gastos")
const ENTRADAS = NotionDataSource.fromKey("entradas")
const ROW_LIMIT = 999
const MAX_IN_FLIGHT = 4

type HorizonState = {
  status: LoadStatus
  months: MonthBucket[]
  hasMore: boolean
  errorMessage: string | null
  chunkCount: number
  chunksDone: number
}

const empty: HorizonState = {
  status: "loading",
  months: [],
  hasMore: false,
  errorMessage: null,
  chunkCount: 0,
  chunksDone: 0,
}

function dateRangeFilter(range: DateRange) {
  return {
    and: [
      { key: "data", date: { onOrAfter: range.start } },
      { key: "data", date: { before: range.endExclusive } },
    ],
  }
}

function onceQuery(
  source: NotionDataSource,
  range: DateRange,
): Promise<DataSourceQuerySnapshot> {
  const query = source.createQuery({ filter: dateRangeFilter(range) })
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
          message: "A consulta demorou demasiado.",
          isRetryable: true,
        },
      } as unknown as DataSourceQuerySnapshot)
    }, 8000)
  })
}

async function runPool<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number,
  onProgress: (done: number) => void,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length)
  let next = 0
  let done = 0
  async function worker() {
    while (next < tasks.length) {
      const i = next++
      results[i] = await tasks[i]()
      done++
      onProgress(done)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, tasks.length) }, () =>
      worker(),
    ),
  )
  return results
}

function parseRows(
  snap: DataSourceQuerySnapshot,
  labelKey: "categoria" | "fonte",
): { rows: MoneyRow[]; hasMore: boolean; error: string | null } {
  if (snap.error) {
    const msg =
      typeof snap.error === "object" &&
      snap.error &&
      "message" in snap.error &&
      typeof (snap.error as { message?: unknown }).message === "string"
        ? (snap.error as { message: string }).message
        : "Falha na consulta"
    return { rows: [], hasMore: false, error: msg }
  }
  const rows: MoneyRow[] = []
  for (const item of snap.items) {
    const { page, data } = item
    const dateProp = data.getPropertyByKey("data")
    const date =
      dateProp?.type === "date"
        ? (dateProp.date?.start?.slice(0, 10) ?? null)
        : null
    const valorProp = data.getPropertyByKey("valor")
    const valor =
      valorProp?.type === "number" && typeof valorProp.number === "number"
        ? valorProp.number
        : null
    if (!date || valor === null) continue
    let label = "Sem etiqueta"
    if (labelKey === "categoria") {
      const cat = data.getPropertyByKey("categoria")
      if (cat?.type === "select" && cat.select?.name) label = cat.select.name
    } else {
      const fonte = data.getPropertyByKey("fonte")
      if (fonte?.type === "select" && fonte.select?.name) label = fonte.select.name
    }
    rows.push({
      id: page.target.pageId,
      date,
      valor,
      label,
    })
  }
  return { rows, hasMore: Boolean(snap.hasMore), error: null }
}

function buildMonthBuckets(
  year: number,
  month: number,
  months: HorizonMonths,
  gastos: MoneyRow[],
  entradas: MoneyRow[],
): MonthBucket[] {
  const buckets: MonthBucket[] = []
  for (let i = months - 1; i >= 0; i--) {
    const m = addMonths(year, month, -i)
    buckets.push({
      key: monthKey(m.year, m.month),
      year: m.year,
      month: m.month,
      label: monthLabel(m.year, m.month),
      entradas: 0,
      saidas: 0,
      saldo: 0,
      entradaCount: 0,
      saidaCount: 0,
    })
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  for (const row of gastos) {
    const key = row.date.slice(0, 7)
    const b = byKey.get(key)
    if (!b) continue
    b.saidas += row.valor
    b.saidaCount += 1
  }
  for (const row of entradas) {
    const key = row.date.slice(0, 7)
    const b = byKey.get(key)
    if (!b) continue
    b.entradas += row.valor
    b.entradaCount += 1
  }
  for (const b of buckets) {
    b.saldo = b.entradas - b.saidas
  }
  return buckets
}

export function useHorizonData(
  period: PeriodState,
  horizon: HorizonMonths,
): HorizonState {
  const anchor = useMemo(() => horizonAnchor(period), [period])
  const range = useMemo(
    () => trailingHorizonRange(anchor.year, anchor.month, horizon),
    [anchor.year, anchor.month, horizon],
  )
  const rangeKey = `${anchor.year}-${anchor.month}:${horizon}:${range.start}`
  const [data, setData] = useState<HorizonState>(empty)
  const gen = useRef(0)

  useEffect(() => {
    const myGen = ++gen.current
    setData({ ...empty, status: "loading" })

    const gastoRanges = monthChunks(range)
    const entradaRanges = [range]
    setData((prev) => ({
      ...prev,
      chunkCount: gastoRanges.length + entradaRanges.length,
      chunksDone: 0,
    }))

    let cancelled = false

    ;(async () => {
      const gastoTasks = gastoRanges.map((r) => () => onceQuery(GASTOS, r))
      const entradaTasks = entradaRanges.map(
        (r) => () => onceQuery(ENTRADAS, r),
      )
      let chunksDone = 0
      const bump = () => {
        chunksDone++
        if (cancelled || gen.current !== myGen) return
        setData((prev) => ({ ...prev, chunksDone }))
      }

      const [gastoSnaps, entradaSnaps] = await Promise.all([
        runPool(gastoTasks, MAX_IN_FLIGHT, bump),
        runPool(entradaTasks, MAX_IN_FLIGHT, bump),
      ])

      if (cancelled || gen.current !== myGen) return

      const gastos: MoneyRow[] = []
      const entradas: MoneyRow[] = []
      const errors: string[] = []
      let hasMore = false

      for (const snap of gastoSnaps) {
        const parsed = parseRows(snap, "categoria")
        if (parsed.error) errors.push(parsed.error)
        else {
          gastos.push(...parsed.rows)
          if (parsed.hasMore) hasMore = true
        }
      }
      for (const snap of entradaSnaps) {
        const parsed = parseRows(snap, "fonte")
        if (parsed.error) errors.push(parsed.error)
        else {
          entradas.push(...parsed.rows)
          if (parsed.hasMore) hasMore = true
        }
      }

      const months = buildMonthBuckets(
        anchor.year,
        anchor.month,
        horizon,
        gastos,
        entradas,
      )
      const hasData = months.some((m) => m.entradaCount + m.saidaCount > 0)
      const status =
        errors.length === 0
          ? hasMore
            ? "partial"
            : "success"
          : hasData
            ? "partial"
            : "error"

      setData({
        status,
        months,
        hasMore,
        errorMessage: errors[0] ?? null,
        chunkCount: gastoRanges.length + entradaRanges.length,
        chunksDone: gastoRanges.length + entradaRanges.length,
      })
    })().catch((err: unknown) => {
      if (cancelled || gen.current !== myGen) return
      setData({
        ...empty,
        status: "error",
        errorMessage:
          err instanceof Error ? err.message : "Erro ao carregar horizonte",
      })
    })

    return () => {
      cancelled = true
    }
  }, [rangeKey, range, horizon, anchor.year, anchor.month])

  return data
}
