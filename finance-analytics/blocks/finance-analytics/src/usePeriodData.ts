import { useEffect, useMemo, useRef, useState } from "react"
import type { NotionDate, NotionRichTextItem } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQueryItem,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import {
  monthChunks,
  resolveRange,
  shouldChunkGastos,
} from "./period"
import type {
  DateRange,
  MoneyRow,
  PeriodData,
  PeriodState,
} from "./types"

const GASTOS = NotionDataSource.fromKey("gastos")
const ENTRADAS = NotionDataSource.fromKey("entradas")
const ROW_LIMIT = 999
const MAX_IN_FLIGHT = 4

function readText(segments: NotionRichTextItem[] | undefined): string {
  if (!segments?.length) return ""
  return segments
    .map((segment) => {
      if (segment.plainText !== undefined) return segment.plainText
      const text = segment.text
      return typeof text === "object" &&
        text !== null &&
        "content" in text &&
        typeof text.content === "string"
        ? text.content
        : ""
    })
    .join("")
    .trim()
}

function parseDate(value: NotionDate | null | undefined): string | null {
  return value?.start?.slice(0, 10) ?? null
}

function parseMoneyRow(
  item: DataSourceQueryItem,
  labelKey: "categoria" | "fonte",
): MoneyRow | null {
  const { page, data } = item
  const dateProp = data.getPropertyByKey("data")
  const date = parseDate(dateProp?.type === "date" ? dateProp.date : null)
  const valorProp = data.getPropertyByKey("valor")
  const valor =
    valorProp?.type === "number" && typeof valorProp.number === "number"
      ? valorProp.number
      : null
  if (!date || valor === null) return null

  let label = "Sem etiqueta"
  if (labelKey === "categoria") {
    const cat = data.getPropertyByKey("categoria")
    if (cat?.type === "select" && cat.select?.name) label = cat.select.name
  } else {
    const fonte = data.getPropertyByKey("fonte")
    if (fonte?.type === "select" && fonte.select?.name) label = fonte.select.name
  }

  const title = data.getPropertyByKey("descricao")
  const descricao =
    title?.type === "title" && !title.restricted
      ? readText(title.title)
      : ""

  return {
    id: page.target.pageId,
    date,
    valor,
    label: label || descricao || "Sem etiqueta",
    descricao: descricao || undefined,
  }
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
    // Hard deadline so a hung bridge call cannot freeze the UI (field guide).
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
  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker(),
  )
  await Promise.all(workers)
  return results
}

function mergeRows(
  snaps: DataSourceQuerySnapshot[],
  labelKey: "categoria" | "fonte",
): { rows: MoneyRow[]; hasMore: boolean; errors: string[] } {
  const byId = new Map<string, MoneyRow>()
  let hasMore = false
  const errors: string[] = []
  for (const snap of snaps) {
    if (snap.hasMore) hasMore = true
    if (snap.error) {
      const msg =
        typeof snap.error === "object" &&
        snap.error &&
        "message" in snap.error &&
        typeof (snap.error as { message?: unknown }).message === "string"
          ? (snap.error as { message: string }).message
          : "Falha na consulta"
      // Empty refresh + error is not "zero rows" (field guide).
      errors.push(msg)
      continue
    }
    for (const item of snap.items) {
      const row = parseMoneyRow(item, labelKey)
      if (row) byId.set(row.id, row)
    }
  }
  return { rows: [...byId.values()], hasMore, errors }
}

const empty: PeriodData = {
  status: "loading",
  gastos: [],
  entradas: [],
  hasMore: false,
  errorMessage: null,
  chunkCount: 0,
  chunksDone: 0,
}

export function usePeriodData(period: PeriodState): PeriodData {
  const range = useMemo(() => resolveRange(period), [period])
  const rangeKey = `${period.mode}:${range.start}:${range.endExclusive}`
  const [data, setData] = useState<PeriodData>(empty)
  const gen = useRef(0)

  useEffect(() => {
    const myGen = ++gen.current
    setData({ ...empty, status: "loading" })

    const chunkGastos = shouldChunkGastos(period.mode, range)
    const gastoRanges = chunkGastos ? monthChunks(range) : [range]
    const entradaRanges = [range]

    setData((prev) => ({
      ...prev,
      chunkCount: gastoRanges.length + entradaRanges.length,
      chunksDone: 0,
    }))

    let cancelled = false

    ;(async () => {
      const gastoTasks = gastoRanges.map(
        (r) => () => onceQuery(GASTOS, r),
      )
      const entradaTasks = entradaRanges.map(
        (r) => () => onceQuery(ENTRADAS, r),
      )

      let chunksDone = 0
      const bump = () => {
        chunksDone++
        if (cancelled || gen.current !== myGen) return
        setData((prev) => ({ ...prev, chunksDone }))
      }

      // Gate gastos chunks; entradas can run in parallel with the pool.
      const [gastoSnaps, entradaSnaps] = await Promise.all([
        runPool(gastoTasks, MAX_IN_FLIGHT, bump),
        runPool(entradaTasks, MAX_IN_FLIGHT, bump),
      ])

      if (cancelled || gen.current !== myGen) return

      const gastos = mergeRows(gastoSnaps, "categoria")
      const entradas = mergeRows(entradaSnaps, "fonte")
      const errors = [...gastos.errors, ...entradas.errors]
      const hasData = gastos.rows.length > 0 || entradas.rows.length > 0
      const status =
        errors.length === 0
          ? gastos.hasMore || entradas.hasMore
            ? "partial"
            : "success"
          : hasData
            ? "partial"
            : "error"

      setData({
        status,
        gastos: gastos.rows,
        entradas: entradas.rows,
        hasMore: gastos.hasMore || entradas.hasMore,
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
          err instanceof Error ? err.message : "Erro ao carregar dados",
      })
    })

    return () => {
      cancelled = true
    }
  }, [rangeKey, period.mode, range])

  return data
}

export function aggregateByLabel(rows: MoneyRow[]): {
  name: string
  total: number
  count: number
}[] {
  const map = new Map<string, { total: number; count: number }>()
  for (const row of rows) {
    const cur = map.get(row.label) ?? { total: 0, count: 0 }
    cur.total += row.valor
    cur.count += 1
    map.set(row.label, cur)
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, total: v.total, count: v.count }))
    .sort((a, b) => b.total - a.total)
}
