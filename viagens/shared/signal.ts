export type SourceStatus = "loading" | "ready" | "no-signal"

export type SourceState<T> = {
  rows: T[]
  total: number
  capped: boolean
  hasMore: boolean
  status: SourceStatus
}

export function emptySource<T>(): SourceState<T> {
  return { rows: [], total: 0, capped: false, hasMore: false, status: "loading" }
}

const lastGood = new Map<string, { rows: unknown[]; total: number; capped: boolean; hasMore: boolean }>()

export function settle<T>(
  key: string,
  rows: T[],
  capped: boolean,
  hasMore: boolean,
  failed: boolean,
): SourceState<T> {
  if (failed && rows.length === 0) {
    const previous = lastGood.get(key) as
      | { rows: T[]; total: number; capped: boolean; hasMore: boolean }
      | undefined
    if (previous) return { ...previous, status: "no-signal" }
    return { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" }
  }
  const state: SourceState<T> = {
    rows,
    total: rows.length,
    capped,
    hasMore,
    status: failed ? "no-signal" : "ready",
  }
  if (!failed) lastGood.set(key, { rows, total: rows.length, capped, hasMore })
  return state
}

export function resetLastGood(): void {
  lastGood.clear()
}
