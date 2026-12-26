import { keptUrl } from "./cover.ts"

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

/** The rows of the last good read, to show while they are read again. */
export function known<T>(key: string): SourceState<T> | null {
  const state = lastGood.get(key) as Omit<SourceState<T>, "status"> | undefined
  return state ? { ...state, status: "ready" } : null
}

/** Addresses that have expired, or are about to, are left out. */
const fresh = (_key: string, value: unknown) => (typeof value === "string" ? keptUrl(value) : value)

/** Everything read so far as text, for the next time the block opens. */
export function packLastGood(): string {
  return JSON.stringify([...lastGood], fresh)
}

/** Takes back what `packLastGood` wrote. Anything it cannot read counts as nothing. */
export function unpackLastGood(text: string | null): void {
  try {
    const entries: unknown = JSON.parse(text ?? "[]", fresh)
    if (!Array.isArray(entries)) return
    for (const [key, state] of entries) {
      if (typeof key === "string" && Array.isArray(state?.rows) && !lastGood.has(key)) lastGood.set(key, state)
    }
  } catch {
    // Written by an older version, or cut short.
  }
}

export function resetLastGood(): void {
  lastGood.clear()
}
