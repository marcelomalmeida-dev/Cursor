import { useEffect, useMemo, useRef, useState } from "react"
import {
  ENTRADAS,
  GASTOS,
  MAX_IN_FLIGHT,
  mergeRows,
  onceQuery,
  runPool,
} from "./gastosQuery"
import {
  monthChunks,
  resolveRange,
  shouldChunkGastos,
} from "./period"
import type { MoneyRow, PeriodData, PeriodState } from "./types"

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
