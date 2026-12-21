/** Pure metrics for the AI system map. No SDK calls. */

export const TOTAL_CAP = 2000

export type ActivityWindow = "30" | "7" | "all"

export type LedState = "off" | "active" | "certified" | "signal"

export type HostGroupId =
  | "mmalmeida.dev"
  | "vercel.app"
  | "notion"
  | "github-releases"
  | "other"

export type CertSplit = {
  certified: number
  draft: number
  needsReview: number
}

export type MemoryRow = {
  id: string
  title: string
  source: string | null
  certification: string | null
  certifiedBy: string | null
  date: string | null
}

export type SkillRow = {
  id: string
  title: string
  certification: string | null
  lastUpdated: string | null
  version: string | null
  lessonIds: string[]
}

export type LessonRow = {
  id: string
  title: string
  agent: string | null
  certification: string | null
  certifiedBy: string | null
  date: string | null
  skillIds: string[]
  enforcedBy: string | null
}

export type LogRow = {
  id: string
  title: string
  agent: string | null
  status: string | null
  date: string | null
  action: string | null
  buildIds: string[]
  skillIds: string[]
  documentIds: string[]
}

export type DocumentRow = {
  id: string
  title: string
  agent: string | null
  date: string | null
  type: string | null
  buildIds: string[]
}

export type BuildRow = {
  id: string
  title: string
  stage: string | null
  repoUrl: string | null
  liveUrl: string | null
  date: string | null
  description: string | null
  nextMilestone: string | null
  releaseTarget: string | null
}

export type RoadmapRow = {
  id: string
  title: string
  status: string | null
  lastEdited: string | null
  buildIds: string[]
  phase: string | null
  targetDate: string | null
  verification: string | null
  testStatus: string | null
  priority: string | null
  category: string | null
}

export type SystemRows = {
  memories: MemoryRow[]
  skills: SkillRow[]
  lessons: LessonRow[]
  logs: LogRow[]
  documents: DocumentRow[]
  builds: BuildRow[]
  roadmap: RoadmapRow[]
}

export const AGENTS = ["Claude", "Gemini", "Notion AI", "ChatGPT", "Other"] as const
export type AgentName = (typeof AGENTS)[number]

/** Gemini and Antigravity are one agent. Other names stay as read. */
export function canonicalAgent(name: string | null | undefined): string | null {
  if (!name) return null
  if (name === "Gemini" || name === "Antigravity") return "Gemini"
  return name
}

export function agentLabel(name: string | null | undefined): string {
  const key = canonicalAgent(name)
  if (!key) return "No agent"
  if (key === "Gemini") return "Gemini · Antigravity"
  return key
}

export function agentsFromRows(rows: SystemRows): string[] {
  const seen = new Set<string>()
  for (const row of rows.memories) {
    const agent = canonicalAgent(row.source)
    if (agent) seen.add(agent)
  }
  for (const row of [...rows.logs, ...rows.documents, ...rows.lessons]) {
    const agent = canonicalAgent(row.agent)
    if (agent) seen.add(agent)
  }
  const preferred = ["Claude", "Gemini", "Notion AI", "ChatGPT", "Other"]
  return [...seen].sort((a, b) => {
    const ai = preferred.indexOf(a)
    const bi = preferred.indexOf(b)
    if (ai === -1 && bi === -1) return a.localeCompare(b)
    if (ai === -1) return 1
    if (bi === -1) return -1
    return ai - bi
  })
}

export type WriteDest = "memories" | "logs" | "documents" | "lessons"

export type AgentWrites = Record<WriteDest, number>

const LIVE_STAGE = "Live / Shipped"
const OPEN_DONE = new Set(["Passed / Done"])

export function dayOf(value: string | null | undefined): string | null {
  if (!value) return null
  const day = value.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

export function windowStart(window: ActivityWindow, today: string): string | null {
  if (window === "all") return null
  const days = window === "7" ? 7 : 30
  const date = new Date(`${today}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

export function inWindow(
  value: string | null | undefined,
  window: ActivityWindow,
  today: string,
): boolean {
  const day = dayOf(value)
  if (!day) return false
  if (day > today) return false
  const start = windowStart(window, today)
  if (!start) return true
  return day >= start
}

export function formatTotal(count: number, capped: boolean): string {
  if (capped || count > TOTAL_CAP) return "2.000+"
  return String(count)
}

export function countCapped(count: number): boolean {
  return count >= TOTAL_CAP
}

/** Group a live URL by host. Returns null when the URL is missing or unreadable. */
export function hostGroup(url: string | null | undefined): HostGroupId | null {
  if (!url) return null
  let host = ""
  let path = ""
  try {
    const parsed = new URL(url)
    host = parsed.hostname.toLowerCase()
    path = parsed.pathname.toLowerCase()
  } catch {
    return null
  }
  if (host === "mmalmeida.dev" || host.endsWith(".mmalmeida.dev")) return "mmalmeida.dev"
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return "vercel.app"
  if (
    host === "app.notion.com" ||
    host === "notion.so" ||
    host.endsWith(".notion.so") ||
    host.endsWith(".notion.site")
  ) {
    return "notion"
  }
  if (host === "github.com" || host.endsWith(".github.com")) {
    if (path.includes("/releases")) return "github-releases"
    return "other"
  }
  return "other"
}

export type DeploySummary = {
  repos: number
  hosts: Record<HostGroupId, number>
}

export function deploySummary(builds: BuildRow[]): DeploySummary {
  const hosts: Record<HostGroupId, number> = {
    "mmalmeida.dev": 0,
    "vercel.app": 0,
    notion: 0,
    "github-releases": 0,
    other: 0,
  }
  let repos = 0
  for (const build of builds) {
    if (build.repoUrl) repos += 1
    const group = hostGroup(build.liveUrl)
    if (group) hosts[group] += 1
  }
  return { repos, hosts }
}

export function certificationSplit(
  rows: Array<{ certification: string | null }>,
): CertSplit {
  const split = { certified: 0, draft: 0, needsReview: 0 }
  for (const row of rows) {
    if (row.certification === "Certified") split.certified += 1
    else if (row.certification === "Needs Review") split.needsReview += 1
    else split.draft += 1
  }
  return split
}

export function allCertified(split: CertSplit, total: number): boolean {
  return total > 0 && split.certified === total && split.needsReview === 0 && split.draft === 0
}

export function ledState(input: {
  touched: number
  needsAttention: boolean
  certified?: boolean
}): LedState {
  if (input.needsAttention) return "signal"
  if (input.certified) return "certified"
  if (input.touched > 0) return "active"
  return "off"
}

export function buildsLive(builds: BuildRow[]): number {
  return builds.filter((build) => build.stage === LIVE_STAGE).length
}

/** Four segments filled by the share of builds that are Live / Shipped. */
export function stageMeterFilled(builds: BuildRow[]): number {
  if (builds.length === 0) return 0
  return Math.round((buildsLive(builds) / builds.length) * 4)
}

export function roadmapCounts(rows: RoadmapRow[]): { open: number; blocked: number } {
  let open = 0
  let blocked = 0
  for (const row of rows) {
    if (row.status === "Blocked") blocked += 1
    if (!row.status || !OPEN_DONE.has(row.status)) open += 1
  }
  return { open, blocked }
}

export function lastLogDate(rows: LogRow[]): string | null {
  let latest: string | null = null
  for (const row of rows) {
    const day = dayOf(row.date)
    if (day && (!latest || day > latest)) latest = day
  }
  return latest
}

function emptyWrites(): AgentWrites {
  return { memories: 0, logs: 0, documents: 0, lessons: 0 }
}

export function agentWriteCounts(
  rows: SystemRows,
  window: ActivityWindow,
  today: string,
): Record<string, AgentWrites> {
  const names = new Set<string>(AGENTS)
  for (const agent of agentsFromRows(rows)) names.add(agent)
  const out = Object.fromEntries([...names].map((agent) => [agent, emptyWrites()])) as Record<
    string,
    AgentWrites
  >
  const bump = (raw: string | null, dest: WriteDest) => {
    const agent = canonicalAgent(raw)
    if (!agent) return
    if (!out[agent]) out[agent] = emptyWrites()
    out[agent][dest] += 1
  }
  for (const row of rows.memories) {
    if (!inWindow(row.date, window, today)) continue
    bump(row.source, "memories")
  }
  for (const row of rows.logs) {
    if (!inWindow(row.date, window, today)) continue
    bump(row.agent, "logs")
  }
  for (const row of rows.documents) {
    if (!inWindow(row.date, window, today)) continue
    bump(row.agent, "documents")
  }
  for (const row of rows.lessons) {
    if (!inWindow(row.date, window, today)) continue
    bump(row.agent, "lessons")
  }
  return out
}

export function marceloCertifications(
  rows: SystemRows,
  window: ActivityWindow,
  today: string,
): { memories: number; lessons: number } {
  let memories = 0
  let lessons = 0
  for (const row of rows.memories) {
    if (row.certifiedBy === "Marcelo" && inWindow(row.date, window, today)) memories += 1
  }
  for (const row of rows.lessons) {
    if (row.certifiedBy === "Marcelo" && inWindow(row.date, window, today)) lessons += 1
  }
  return { memories, lessons }
}

export function writeTotal(
  counts: Record<AgentName, AgentWrites>,
  marcelo: { memories: number; lessons: number },
): number {
  let total = marcelo.memories + marcelo.lessons
  for (const writes of Object.values(counts)) {
    total += writes.memories + writes.logs + writes.documents + writes.lessons
  }
  return total
}

export function touchedCount(
  dates: Array<string | null | undefined>,
  window: ActivityWindow,
  today: string,
): number {
  return dates.filter((date) => inWindow(date, window, today)).length
}

export function latestRows<T extends { title: string; date: string | null }>(
  rows: T[],
  limit = 5,
): T[] {
  return [...rows]
    .sort((a, b) => (dayOf(b.date) ?? "").localeCompare(dayOf(a.date) ?? ""))
    .slice(0, limit)
}
