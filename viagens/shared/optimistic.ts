export type PlacePatch = {
  dateStart?: string | null
  dateEnd?: string | null
  visited?: boolean
}

export type OptimisticState<T extends { id: string }> = {
  rows: T[]
  pending: Record<string, PlacePatch>
}

export function applyOptimistic<T extends { id: string }>(
  rows: T[],
  id: string,
  patch: PlacePatch,
): T[] {
  return rows.map((row) => (row.id === id ? { ...row, ...patch } : row))
}

export function rollbackOptimistic<T extends { id: string }>(
  rows: T[],
  previous: T,
): T[] {
  return rows.map((row) => (row.id === previous.id ? previous : row))
}

/** Errored empty snapshots are no-signal, never "no rows". */
export function isNoSignal(status: string, itemCount: number, failed: boolean): boolean {
  return failed && itemCount === 0 && status !== "ready"
}
