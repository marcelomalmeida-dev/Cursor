import {
  NotionDataSource,
  type DataSourceQueryItem,
  type DataSourceQuerySnapshot,
  type NotionDataSourceFilter,
} from "@notionhq/custom-blocks/data-sources"
import type { NotionPage, NotionPageData } from "@notionhq/custom-blocks/pages"

export const ROW_LIMIT = 999
export const MAX_IN_FLIGHT = 3
export const QUERY_DEADLINE_MS = 8000

export type Item = DataSourceQueryItem

export function tripFilter(trip: string | NotionPage): NotionDataSourceFilter {
  return { key: "destinos", relation: { contains: trip } }
}

export function once(
  source: NotionDataSource,
  filter?: NotionDataSourceFilter,
): Promise<DataSourceQuerySnapshot> {
  const query = source.createQuery(filter ? { filter } : {})
  return new Promise((resolve) => {
    let settled = false
    const unsubscribe = query.subscribe({
      limit: ROW_LIMIT,
      onSnapshot: (snapshot) => {
        if (settled || snapshot.status === "loading") return
        settled = true
        unsubscribe()
        resolve(snapshot)
      },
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
    }, QUERY_DEADLINE_MS)
  })
}

export async function runPool<T>(tasks: Array<() => Promise<T>>): Promise<T[]> {
  const results: T[] = new Array(tasks.length)
  let next = 0
  async function worker() {
    while (next < tasks.length) {
      const index = next++
      results[index] = await tasks[index]()
    }
  }
  const workers = Array.from(
    { length: Math.min(MAX_IN_FLIGHT, Math.max(tasks.length, 1)) },
    () => worker(),
  )
  await Promise.all(workers)
  return results
}

export type Loaded = {
  items: Item[]
  capped: boolean
  hasMore: boolean
  failed: boolean
}

export async function loadSource(
  source: NotionDataSource,
  filter?: NotionDataSourceFilter,
): Promise<Loaded> {
  const snapshot = await once(source, filter)
  const emptyError = snapshot.status === "error" && snapshot.items.length === 0
  return {
    items: snapshot.items,
    capped: snapshot.hasMore,
    hasMore: snapshot.hasMore,
    failed: emptyError || snapshot.status === "error",
  }
}

export async function getPageWithDeadline(
  page: NotionPage,
  deadlineMs = QUERY_DEADLINE_MS,
): Promise<{ status: "success"; data: NotionPageData } | { status: "error" }> {
  let timer: number | undefined
  try {
    const result = await Promise.race([
      page.get(),
      new Promise<{ status: "error" }>((resolve) => {
        timer = window.setTimeout(() => resolve({ status: "error" }), deadlineMs)
      }),
    ])
    if (result.status === "success") return { status: "success", data: result.data }
    return { status: "error" }
  } catch {
    return { status: "error" }
  } finally {
    if (timer !== undefined) window.clearTimeout(timer)
  }
}
