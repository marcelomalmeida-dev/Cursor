import { useEffect, useRef, useState } from "react"
import type { NotionRichTextItem } from "@notionhq/custom-blocks"
import {
  NotionDataSource,
  type DataSourceQueryItem,
  type DataSourceQuerySnapshot,
  type NotionDataSourceFilter,
} from "@notionhq/custom-blocks/data-sources"
import {
  TOTAL_CAP,
  normId,
  normalizeAgent,
  windowStart,
  type ActivityWindow,
  type BuildRow,
  type DocumentRow,
  type LessonRow,
  type LogRow,
  type MemoryRow,
  type PostRow,
  type RoadmapRow,
  type SkillRow,
  type SystemRows,
} from "./metrics"

const ROW_LIMIT = 999
const MAX_IN_FLIGHT = 3
const QUERY_DEADLINE_MS = 8000

type Item = DataSourceQueryItem

export type SourceStatus = "loading" | "ready" | "no-signal"

export type SourceState<T> = {
  rows: T[]
  total: number
  capped: boolean
  status: SourceStatus
}

export type SystemData = {
  memories: SourceState<MemoryRow>
  skills: SourceState<SkillRow>
  lessons: SourceState<LessonRow>
  logs: SourceState<LogRow>
  documents: SourceState<DocumentRow>
  builds: SourceState<BuildRow>
  roadmap: SourceState<RoadmapRow>
  /** Optional source: "no-signal" when Posts is not bound to the block. */
  posts: SourceState<PostRow>
}

function emptySource<T>(): SourceState<T> {
  return { rows: [], total: 0, capped: false, status: "loading" }
}

const EMPTY: SystemData = {
  memories: emptySource(),
  skills: emptySource(),
  lessons: emptySource(),
  logs: emptySource(),
  documents: emptySource(),
  builds: emptySource(),
  roadmap: emptySource(),
  posts: emptySource(),
}

const lastGood = new Map<string, { rows: unknown[]; total: number; capped: boolean }>()

function text(segments: NotionRichTextItem[] | null | undefined): string {
  if (!segments?.length) return ""
  return segments
    .map((segment) => {
      if (segment.plainText !== undefined) return segment.plainText
      const value = segment.text
      return typeof value === "object" &&
        value !== null &&
        "content" in value &&
        typeof value.content === "string"
        ? value.content
        : ""
    })
    .join("")
    .trim()
}

function prop(item: Item, key: string) {
  return item.data.getPropertyByKey(key)
}

function titleOf(item: Item, key: string): string {
  const value = prop(item, key)
  return value?.type === "title" && !value.restricted ? text(value.title) : ""
}

function selectOf(item: Item, key: string): string | null {
  const value = prop(item, key)
  if (value?.type === "select" && value.select?.name) return value.select.name
  if (value?.type === "status" && value.status?.name) return value.status.name
  return null
}

function dateOf(item: Item, key: string): string | null {
  const value = prop(item, key)
  if (value?.type === "date") return value.date?.start?.slice(0, 10) ?? null
  if (value?.type === "last_edited_time") return value.lastEditedTime?.slice(0, 10) ?? null
  return null
}

function urlOf(item: Item, key: string): string | null {
  const value = prop(item, key)
  return value?.type === "url" && value.url ? value.url : null
}

function richOf(item: Item, key: string): string | null {
  const value = prop(item, key)
  if (value?.type === "rich_text" && !value.restricted) return text(value.richText) || null
  return null
}

function relationOf(item: Item, key: string): string[] {
  const value = prop(item, key)
  if (value?.type !== "relation" || value.restricted) return []
  return value.relation.map((entry) => normId(entry.id))
}

function pageId(item: Item): string {
  return normId(item.page.target.pageId)
}

function once(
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
          message: "The query took too long.",
          isRetryable: true,
        },
      } as unknown as DataSourceQuerySnapshot)
    }, QUERY_DEADLINE_MS)
  })
}

async function runPool<T>(tasks: Array<() => Promise<T>>): Promise<T[]> {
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

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function midpoint(start: string, end: string): string {
  const from = Date.parse(`${start}T00:00:00Z`)
  const to = Date.parse(`${end}T00:00:00Z`)
  return new Date(from + Math.floor((to - from) / 2)).toISOString().slice(0, 10)
}

function dateWindow(key: string, start: string, end: string): NotionDataSourceFilter {
  return {
    and: [
      { key, date: { onOrAfter: start } },
      { key, date: { before: end } },
    ],
  }
}

type Loaded = {
  items: Item[]
  capped: boolean
  failed: boolean
}

/**
 * Queries have no cursor. A result with hasMore is split into date windows
 * until each window fits, the 2,000-row cap is hit, or a single day still overflows.
 */
async function loadSource(
  source: NotionDataSource,
  dateKey: string | null,
  start: string | null,
  end: string,
): Promise<Loaded> {
  const items: Item[] = []
  const seen = new Set<string>()
  let failed = false
  let capped = false

  const take = (batch: Item[]) => {
    for (const item of batch) {
      const id = pageId(item)
      if (seen.has(id)) continue
      seen.add(id)
      items.push(item)
      if (items.length >= TOTAL_CAP) {
        capped = true
        return
      }
    }
  }

  async function pull(filter: NotionDataSourceFilter | undefined, from: string | null, to: string) {
    if (capped) return
    const snapshot = await once(source, filter)
    const emptyError = snapshot.status === "error" && snapshot.items.length === 0
    if (emptyError) {
      failed = true
      return
    }
    if (snapshot.status === "error") failed = true
    if (!snapshot.hasMore) {
      take(snapshot.items)
      return
    }
    if (!dateKey || !from || from >= to) {
      capped = true
      take(snapshot.items)
      return
    }
    const mid = midpoint(from, to)
    if (mid <= from || mid >= to) {
      capped = true
      take(snapshot.items)
      return
    }
    await pull(dateWindow(dateKey, from, mid), from, mid)
    await pull(dateWindow(dateKey, mid, to), mid, to)
  }

  const initial = dateKey && start ? dateWindow(dateKey, start, end) : undefined
  await pull(initial, start ?? "2000-01-01", end)
  return { items, capped, failed }
}

async function finishLarge<T>(
  key: string,
  source: NotionDataSource,
  rows: T[],
  totals: Loaded,
  activityStart: string | null,
  end: string,
): Promise<SourceState<T>> {
  const totalState = settle(`${key}:total`, rows, totals.capped, totals.failed)
  if (!activityStart || totals.failed) return totalState
  const activity = await loadSource(source, "date", activityStart, end)
  if (activity.failed && activity.items.length === 0) {
    return { ...totalState, status: "no-signal" }
  }
  return {
    ...totalState,
    status: activity.failed ? "no-signal" : totalState.status,
  }
}

function settle<T>(key: string, rows: T[], capped: boolean, failed: boolean): SourceState<T> {
  if (failed && rows.length === 0) {
    const previous = lastGood.get(key) as { rows: T[]; total: number; capped: boolean } | undefined
    if (previous) return { ...previous, status: "no-signal" }
    return { rows: [], total: 0, capped: false, status: "no-signal" }
  }
  const state: SourceState<T> = {
    rows,
    total: rows.length,
    capped,
    status: failed ? "no-signal" : "ready",
  }
  if (!failed) lastGood.set(key, { rows, total: rows.length, capped })
  return state
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10)
}

export function useSystemData(activityWindow: ActivityWindow): SystemData {
  const [data, setData] = useState<SystemData>(EMPTY)
  const gen = useRef(0)

  useEffect(() => {
    const my = ++gen.current
    const today = todayYmd()
    const end = addDays(today, 1)
    const activityStart = windowStart(activityWindow, today)

    async function load() {
      let sources: Record<Exclude<keyof SystemData, "posts">, NotionDataSource>
      try {
        sources = {
          memories: NotionDataSource.fromKey("memories"),
          skills: NotionDataSource.fromKey("skills"),
          lessons: NotionDataSource.fromKey("lessons"),
          logs: NotionDataSource.fromKey("logs"),
          documents: NotionDataSource.fromKey("documents"),
          builds: NotionDataSource.fromKey("builds"),
          roadmap: NotionDataSource.fromKey("roadmap"),
        }
      } catch {
        if (gen.current !== my) return
        setData({
          memories: { ...emptySource(), status: "no-signal" },
          skills: { ...emptySource(), status: "no-signal" },
          lessons: { ...emptySource(), status: "no-signal" },
          logs: { ...emptySource(), status: "no-signal" },
          documents: { ...emptySource(), status: "no-signal" },
          builds: { ...emptySource(), status: "no-signal" },
          roadmap: { ...emptySource(), status: "no-signal" },
          posts: { ...emptySource(), status: "no-signal" },
        })
        return
      }
      // Posts is optional: an instance bound before it existed keeps working.
      let postsSource: NotionDataSource | null = null
      try {
        postsSource = NotionDataSource.fromKey("posts")
      } catch {
        postsSource = null
      }

      const next: SystemData = { ...EMPTY, posts: { ...emptySource(), status: "no-signal" } }

      const jobs: Array<() => Promise<void>> = [
        async () => {
          const loaded = await loadSource(sources.skills, null, null, end)
          next.skills = settle(
            "skills",
            loaded.items.map((item) => ({
              id: pageId(item),
              title: titleOf(item, "skillName"),
              certification: selectOf(item, "certification"),
              lastUpdated: dateOf(item, "lastUpdated") ?? item.data.lastEditedTime,
              version: richOf(item, "version"),
              lessonIds: relationOf(item, "lessons"),
            })),
            loaded.capped,
            loaded.failed,
          )
        },
        async () => {
          const loaded = await loadSource(sources.lessons, "date", null, end)
          next.lessons = settle(
            "lessons",
            loaded.items.map((item) => ({
              id: pageId(item),
              title: titleOf(item, "lesson"),
              agent: normalizeAgent(selectOf(item, "agent")),
              certification: selectOf(item, "certification"),
              certifiedBy: selectOf(item, "certifiedBy"),
              date: dateOf(item, "date"),
              enforcedBy: selectOf(item, "enforcedBy"),
              skillIds: relationOf(item, "skill"),
            })),
            loaded.capped,
            loaded.failed,
          )
        },
        async () => {
          const loaded = await loadSource(sources.builds, "date", null, end)
          next.builds = settle(
            "builds",
            loaded.items.map((item) => ({
              id: pageId(item),
              title: titleOf(item, "name"),
              stage: selectOf(item, "stage"),
              repoUrl: urlOf(item, "repoUrl"),
              liveUrl: urlOf(item, "liveUrl"),
              date: dateOf(item, "date"),
              type: selectOf(item, "type"),
              description: richOf(item, "description"),
              nextMilestone: richOf(item, "nextMilestone"),
              releaseTarget: dateOf(item, "releaseTarget"),
            })),
            loaded.capped,
            loaded.failed,
          )
        },
        async () => {
          const loaded = await loadSource(sources.roadmap, null, null, end)
          next.roadmap = settle(
            "roadmap",
            loaded.items.map((item) => ({
              id: pageId(item),
              title: titleOf(item, "feature"),
              status: selectOf(item, "status"),
              lastEdited: item.data.lastEditedTime,
              buildIds: relationOf(item, "build"),
              phase: selectOf(item, "phase"),
              testStatus: selectOf(item, "testStatus"),
              priority: selectOf(item, "priority"),
              targetDate: dateOf(item, "targetDate"),
              verification: richOf(item, "verification"),
            })),
            loaded.capped,
            loaded.failed,
          )
        },
      ]

      if (postsSource) {
        const source = postsSource
        jobs.push(async () => {
          const loaded = await loadSource(source, null, null, end)
          next.posts = settle(
            "posts",
            loaded.items.map((item) => ({
              id: pageId(item),
              title: titleOf(item, "title"),
              agent: normalizeAgent(selectOf(item, "agent")),
              state: selectOf(item, "state"),
              // Ideas have no publish date yet: fall back to when the row was made.
              date: dateOf(item, "date") ?? item.data.createdTime?.slice(0, 10) ?? null,
            })),
            loaded.capped,
            loaded.failed,
          )
        })
      }

      const large = [
        {
          key: "memories" as const,
          parse: (item: Item): MemoryRow => ({
            id: pageId(item),
            title: titleOf(item, "title"),
            source: normalizeAgent(selectOf(item, "source")),
            certification: selectOf(item, "certification"),
            certifiedBy: selectOf(item, "certifiedBy"),
            date: dateOf(item, "date"),
          }),
        },
        {
          key: "logs" as const,
          parse: (item: Item): LogRow => ({
            id: pageId(item),
            title: titleOf(item, "entry"),
            agent: normalizeAgent(selectOf(item, "agent")),
            status: selectOf(item, "status"),
            date: dateOf(item, "date"),
            action: selectOf(item, "action"),
            system: selectOf(item, "system"),
            buildIds: relationOf(item, "build"),
            skillIds: relationOf(item, "skill"),
            documentIds: relationOf(item, "document"),
          }),
        },
        {
          key: "documents" as const,
          parse: (item: Item): DocumentRow => ({
            id: pageId(item),
            title: titleOf(item, "title"),
            agent: normalizeAgent(selectOf(item, "agent")),
            date: dateOf(item, "date"),
            type: selectOf(item, "type"),
            buildIds: relationOf(item, "build"),
          }),
        },
      ]

      for (const entry of large) {
        jobs.push(async () => {
          const totals = await loadSource(sources[entry.key], "date", null, end)
          if (entry.key === "memories") {
            const rows = totals.items.map(entry.parse)
            next.memories = await finishLarge("memories", sources.memories, rows, totals, activityStart, end)
            return
          }
          if (entry.key === "logs") {
            const rows = totals.items.map(entry.parse)
            next.logs = await finishLarge("logs", sources.logs, rows, totals, activityStart, end)
            return
          }
          const rows = totals.items.map(entry.parse)
          next.documents = await finishLarge("documents", sources.documents, rows, totals, activityStart, end)
        })
      }

      await runPool(jobs)
      if (gen.current !== my) return
      setData(next)
    }

    void load()
  }, [activityWindow])

  return data
}

export function rowsOf(data: SystemData): SystemRows {
  return {
    memories: data.memories.rows,
    skills: data.skills.rows,
    lessons: data.lessons.rows,
    logs: data.logs.rows,
    documents: data.documents.rows,
    builds: data.builds.rows,
    roadmap: data.roadmap.rows,
    posts: data.posts.rows,
  }
}
