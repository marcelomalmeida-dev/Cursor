import { useCallback, useEffect, useRef, useState } from "react"
import type { NotionRichTextItem } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQuerySnapshot,
} from "@notionhq/custom-blocks/data-sources"
import type { NotionPage } from "@notionhq/custom-blocks/pages"

const CATEGORIAS = NotionDataSource.fromKey("categorias")
const ROW_LIMIT = 100

export type CategoryGoalRow = {
  name: string
  /** Monthly objective in EUR; null if unset */
  objectivoMensal: number | null
  page: NotionPage
}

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

function onceAll(): Promise<DataSourceQuerySnapshot> {
  const query = CATEGORIAS.createQuery({})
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
          message: "Objectivos indisponíveis.",
          isRetryable: true,
        },
      } as unknown as DataSourceQuerySnapshot)
    }, 8000)
  })
}

/** Map of lowercase category name → monthly objective + page refs. */
export function useCategoryGoals(): {
  byName: Map<string, number | null>
  rows: CategoryGoalRow[]
  status: "loading" | "ready" | "error"
  canEdit: boolean
  setCanEdit: (v: boolean) => void
  refresh: () => void
  updateLocal: (name: string, value: number | null) => void
} {
  const [byName, setByName] = useState<Map<string, number | null>>(
    () => new Map(),
  )
  const [rows, setRows] = useState<CategoryGoalRow[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [canEdit, setCanEdit] = useState(true)
  const [tick, setTick] = useState(0)
  const gen = useRef(0)

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  const updateLocal = useCallback((name: string, value: number | null) => {
    const key = name.toLocaleLowerCase("pt-PT")
    setByName((prev) => {
      const next = new Map(prev)
      next.set(key, value)
      return next
    })
    setRows((prev) =>
      prev.map((r) =>
        r.name.toLocaleLowerCase("pt-PT") === key
          ? { ...r, objectivoMensal: value }
          : r,
      ),
    )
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
        const list: CategoryGoalRow[] = []
        for (const item of snap.items) {
          const nome = item.data.getPropertyByKey("nome")
          const name =
            nome?.type === "title" && !nome.restricted
              ? readText(nome.title)
              : ""
          if (!name) continue
          const obj = item.data.getPropertyByKey("objectivoMensal")
          const value =
            obj?.type === "number" && typeof obj.number === "number"
              ? obj.number
              : null
          map.set(name.toLocaleLowerCase("pt-PT"), value)
          list.push({ name, objectivoMensal: value, page: item.page })
        }
        list.sort((a, b) => a.name.localeCompare(b.name, "pt-PT"))
        setByName(map)
        setRows(list)
        setStatus("ready")
      })
      .catch(() => {
        if (gen.current !== my) return
        setStatus("error")
      })
  }, [tick])

  return {
    byName,
    rows,
    status,
    canEdit,
    setCanEdit,
    refresh,
    updateLocal,
  }
}

export function goalForPeriod(
  monthly: number | null | undefined,
  monthCount: number,
): number | null {
  if (monthly == null || monthly <= 0 || monthCount <= 0) return null
  return monthly * monthCount
}

export type GoalTone = "ok" | "warn" | "over" | "none"

export function goalTone(spend: number, goal: number | null): GoalTone {
  if (goal == null || goal <= 0) return "none"
  const ratio = spend / goal
  if (ratio > 1) return "over"
  if (ratio >= 0.85) return "warn"
  return "ok"
}
