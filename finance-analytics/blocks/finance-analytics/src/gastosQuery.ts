import type { NotionDate, NotionRichTextItem } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQueryItem,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import type { DateRange, MoneyRow } from "./types"

export const GASTOS = NotionDataSource.fromKey("gastos")
export const ENTRADAS = NotionDataSource.fromKey("entradas")
const ROW_LIMIT = 999
export const MAX_IN_FLIGHT = 4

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

  let conta: string | undefined
  let subscricaoId: string | undefined
  if (labelKey === "categoria") {
    const c = data.getPropertyByKey("conta")
    if (c?.type === "select" && c.select?.name) conta = c.select.name
    const sub = data.getPropertyByKey("subscricao")
    if (sub?.type === "relation" && !sub.restricted && sub.relation[0]) {
      subscricaoId = sub.relation[0].id
    }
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
    conta,
    subscricaoId,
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

export function onceQuery(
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

export async function runPool<T>(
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

export function mergeRows(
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

