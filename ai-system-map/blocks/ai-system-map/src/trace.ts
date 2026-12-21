/**
 * Build trace: everything that moved through one build, laid out as a workflow.
 * Pure functions, no SDK calls.
 *
 * Context   documents linked to the build, or linked from its logs
 * Work      logs linked to the build, one lane per agent
 * Junction  skills its logs used and the lessons that correct them: the shared rules
 *           where this build meets the rest of the system
 * Delivery  stage, repo, live URL and roadmap items by phase
 *
 * A "junction" is any document or skill that this build shares with at least one other
 * build. The junction map lists them with the builds on the other side.
 */
import type {
  BuildRow,
  DocumentRow,
  LessonRow,
  LogRow,
  RoadmapRow,
  SkillRow,
  SystemRows,
} from "./metrics"

// Kept local (same as metrics.dayOf) so this module has no runtime imports and the
// node test runner can load it without a bundler.
function dayOf(value: string | null | undefined): string | null {
  if (!value) return null
  const day = value.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

export type CardKind = "document" | "log" | "skill" | "lesson" | "roadmap" | "ship"

/** off: idle · neutral: done, nothing to flag · active: in motion · pass: verified · fault: blocked or needs review */
export type Tone = "off" | "neutral" | "active" | "pass" | "fault"

export type TraceCard = {
  key: string
  rowId: string
  kind: CardKind
  title: string
  date: string | null
  agent: string | null
  tone: Tone
  /** Short facts under the title, already worded for the UI. */
  meta: string[]
  /** Other builds that share this document or skill. Empty when it isn't a junction. */
  sharedWith: string[]
  /** Logs of this build that touch the card (documents and skills). */
  logsHere: number
  /** Logs across the whole system that touch the card (documents and skills). */
  logsTotal: number
}

export type EdgeKind = "informs" | "uses" | "corrects" | "verifies" | "shared"

export type TraceEdge = { from: string; to: string; kind: EdgeKind }

export type Lane = { agent: string; cards: TraceCard[] }

export type PhaseGroup = { phase: string; cards: TraceCard[] }

export type SharedBuild = {
  build: BuildRow
  via: Array<{ key: string; title: string; kind: "document" | "skill" }>
}

export type TimelinePoint = {
  key: string
  date: string
  agent: string
  kind: "document" | "log" | "roadmap"
}

export type Impact = {
  logs: number
  documents: number
  roadmap: number
  done: number
  blocked: number
  skills: number
  lessons: number
  agents: number
  junctions: number
  sharedBuilds: number
  first: string | null
  last: string | null
}

export type Trace = {
  build: BuildRow
  context: TraceCard[]
  work: Lane[]
  skills: TraceCard[]
  lessons: TraceCard[]
  ship: TraceCard
  phases: PhaseGroup[]
  edges: TraceEdge[]
  junctions: TraceCard[]
  shared: SharedBuild[]
  timeline: TimelinePoint[]
  impact: Impact
  /** True when Vault-wide logs (no build, System = Docs & Vault) were folded into Junction. */
  vaultWide: boolean
}

export const CONTEXT_TYPES = new Set(["Research", "PRD / Plan", "Architecture", "Design"])
export const PHASES = ["M0 · Setup", "MVP / Phase 1", "Phase 2", "Launch & GTM", "Post-Launch"]
export const STAGES = [
  "Live / Shipped",
  "Launch Ready",
  "Testing & QA",
  "In Development",
  "Discovery & Context",
  "Idea",
  "Paused / Archived",
]
export const AGENT_ORDER = ["Claude", "Gemini", "ChatGPT", "Grok Build", "Grok Bot", "Notion AI", "Other"]
export const CARD_CAP = 8

const DONE = "Passed / Done"
const UNPHASED = "No phase"
const NO_AGENT = "Other"

export const keyOf = (kind: CardKind, id: string) => `${kind}:${id}`

/** The Vault hub's build. Its logs often carry no build relation, so they are folded in. */
export function isJunctionBuild(build: BuildRow | undefined): boolean {
  return Boolean(build && /^junction\b/i.test(build.title.trim()))
}

function byDateDesc<T extends { date: string | null }>(a: T, b: T): number {
  const left = dayOf(a.date) ?? ""
  const right = dayOf(b.date) ?? ""
  if (left === right) return 0
  if (!left) return 1
  if (!right) return -1
  return right.localeCompare(left)
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

function logTone(row: LogRow): Tone {
  if (row.status === "Blocked") return "fault"
  if (row.status === "Pending Review") return "active"
  return "neutral"
}

function roadmapTone(row: RoadmapRow): Tone {
  if (row.status === "Blocked") return "fault"
  if (row.status === DONE) return "pass"
  if (row.status === "In Progress" || row.status === "Testing / QA") return "active"
  return "off"
}

function certTone(certification: string | null): Tone {
  if (certification === "Needs Review") return "fault"
  if (certification === "Certified") return "pass"
  return "neutral"
}

export function stageTone(stage: string | null): Tone {
  if (stage === "Live / Shipped") return "pass"
  if (stage === "Paused / Archived") return "off"
  if (stage === "Idea" || stage === "Discovery & Context" || !stage) return "off"
  return "active"
}

/** Four-bar StageMeter fill for a build stage. */
export function stageFill(stage: string | null): number {
  switch (stage) {
    case "Live / Shipped":
      return 4
    case "Launch Ready":
    case "Testing & QA":
      return 3
    case "In Development":
      return 2
    case "Idea":
    case "Discovery & Context":
      return 1
    default:
      return 0
  }
}

/** Logs that belong to the build. For Junction, Vault-wide logs with no build join in. */
export function logsForBuild(build: BuildRow, logs: LogRow[], vaultWide: boolean): LogRow[] {
  return logs.filter((log) => {
    const ids = log.buildIds ?? []
    if (ids.includes(build.id)) return true
    return vaultWide && ids.length === 0 && log.system === "Docs & Vault"
  })
}

export function buildTrace(
  buildId: string,
  rows: SystemRows,
  options: { vaultWide?: boolean } = {},
): Trace | null {
  const build = rows.builds.find((row) => row.id === buildId)
  if (!build) return null
  const vaultWide = options.vaultWide ?? isJunctionBuild(build)

  const docById = new Map(rows.documents.map((row) => [row.id, row]))
  const skillById = new Map(rows.skills.map((row) => [row.id, row]))
  const buildById = new Map(rows.builds.map((row) => [row.id, row]))

  const logs = logsForBuild(build, rows.logs, vaultWide).sort(byDateDesc)

  // System-wide reach: which builds and how many logs touch each document and skill.
  const docBuilds = new Map<string, Set<string>>()
  const docLogs = new Map<string, number>()
  const skillBuilds = new Map<string, Set<string>>()
  const skillLogs = new Map<string, number>()
  const add = (map: Map<string, Set<string>>, key: string, ids: string[]) => {
    const set = map.get(key) ?? new Set<string>()
    for (const id of ids) set.add(id)
    map.set(key, set)
  }
  for (const doc of rows.documents) add(docBuilds, doc.id, doc.buildIds ?? [])
  for (const log of rows.logs) {
    for (const id of log.documentIds ?? []) {
      add(docBuilds, id, log.buildIds ?? [])
      docLogs.set(id, (docLogs.get(id) ?? 0) + 1)
    }
    for (const id of log.skillIds ?? []) {
      add(skillBuilds, id, log.buildIds ?? [])
      skillLogs.set(id, (skillLogs.get(id) ?? 0) + 1)
    }
  }
  const others = (set: Set<string> | undefined) =>
    [...(set ?? [])].filter((id) => id !== build.id && buildById.has(id))

  // Context: documents on the build plus documents its logs link.
  const contextIds = new Set<string>()
  for (const doc of rows.documents) if ((doc.buildIds ?? []).includes(build.id)) contextIds.add(doc.id)
  const docHere = new Map<string, number>()
  for (const log of logs) {
    for (const id of log.documentIds ?? []) {
      if (!docById.has(id)) continue
      contextIds.add(id)
      docHere.set(id, (docHere.get(id) ?? 0) + 1)
    }
  }
  const context: TraceCard[] = [...contextIds]
    .map((id) => docById.get(id) as DocumentRow)
    .map((doc) => {
      const sharedWith = others(docBuilds.get(doc.id))
      const here = docHere.get(doc.id) ?? 0
      const direct = (doc.buildIds ?? []).includes(build.id)
      const meta = [doc.type ?? "Document"]
      if (!direct) meta.push("via logs")
      if (here > 0) meta.push(plural(here, "log"))
      return {
        key: keyOf("document", doc.id),
        rowId: doc.id,
        kind: "document" as const,
        title: doc.title || "Untitled",
        date: dayOf(doc.date),
        agent: doc.agent,
        tone: "neutral" as Tone,
        meta,
        sharedWith,
        logsHere: here,
        logsTotal: docLogs.get(doc.id) ?? 0,
      }
    })
    // Most used context first: what fed the most work here, then the widest reach.
    .sort(
      (a, b) =>
        Number(CONTEXT_TYPES.has(b.meta[0])) - Number(CONTEXT_TYPES.has(a.meta[0])) ||
        b.logsHere - a.logsHere ||
        b.sharedWith.length - a.sharedWith.length ||
        byDateDesc(a, b),
    )

  // Work: one lane per agent.
  const laneMap = new Map<string, TraceCard[]>()
  for (const log of logs) {
    const agent = log.agent ?? NO_AGENT
    const meta: string[] = []
    if (log.action) meta.push(log.action)
    if (log.status) meta.push(log.status)
    if (!(log.buildIds ?? []).includes(build.id)) meta.push("Vault-wide")
    const card: TraceCard = {
      key: keyOf("log", log.id),
      rowId: log.id,
      kind: "log",
      title: log.title || "Untitled",
      date: dayOf(log.date),
      agent,
      tone: logTone(log),
      meta,
      sharedWith: [],
      logsHere: 0,
      logsTotal: 0,
    }
    laneMap.set(agent, [...(laneMap.get(agent) ?? []), card])
  }
  const work: Lane[] = [...laneMap.entries()]
    .map(([agent, cards]) => ({ agent, cards }))
    .sort((a, b) => rank(a.agent) - rank(b.agent) || b.cards.length - a.cards.length)

  // Junction: skills used by this build's logs, and their lessons.
  const skillHere = new Map<string, number>()
  for (const log of logs) {
    for (const id of log.skillIds ?? []) {
      if (!skillById.has(id)) continue
      skillHere.set(id, (skillHere.get(id) ?? 0) + 1)
    }
  }
  const skills: TraceCard[] = [...skillHere.keys()]
    .map((id) => skillById.get(id) as SkillRow)
    .map((skill) => {
      const here = skillHere.get(skill.id) ?? 0
      const meta = [skill.version ? `${skill.version}` : "no version", skill.certification ?? "Draft"]
      meta.push(plural(here, "log"))
      return {
        key: keyOf("skill", skill.id),
        rowId: skill.id,
        kind: "skill" as const,
        title: skill.title || "Untitled",
        date: dayOf(skill.lastUpdated),
        agent: null,
        tone: certTone(skill.certification),
        meta,
        sharedWith: others(skillBuilds.get(skill.id)),
        logsHere: here,
        logsTotal: skillLogs.get(skill.id) ?? 0,
      }
    })
    .sort((a, b) => b.logsHere - a.logsHere || b.sharedWith.length - a.sharedWith.length)

  const skillIds = new Set(skillHere.keys())
  const lessonRows: LessonRow[] = rows.lessons.filter((lesson) => {
    const fromLesson = (lesson.skillIds ?? []).some((id) => skillIds.has(id))
    const fromSkill = [...skillIds].some((id) => (skillById.get(id)?.lessonIds ?? []).includes(lesson.id))
    return fromLesson || fromSkill
  })
  const lessons: TraceCard[] = lessonRows
    .map((lesson) => ({
      key: keyOf("lesson", lesson.id),
      rowId: lesson.id,
      kind: "lesson" as const,
      title: lesson.title || "Untitled",
      date: dayOf(lesson.date),
      agent: lesson.agent,
      tone: certTone(lesson.certification),
      meta: [lesson.enforcedBy ?? "Prose", lesson.certification ?? "Draft"],
      sharedWith: [],
      logsHere: 0,
      logsTotal: 0,
    }))
    .sort(byDateDesc)

  // Delivery: ship card and roadmap by phase.
  const roadmap = rows.roadmap.filter((row) => (row.buildIds ?? []).includes(build.id))
  const shipMeta = [build.stage ?? "No stage"]
  if (build.releaseTarget) shipMeta.push(`target ${build.releaseTarget}`)
  const ship: TraceCard = {
    key: keyOf("ship", build.id),
    rowId: build.id,
    kind: "ship",
    title: build.title,
    date: dayOf(build.releaseTarget),
    agent: null,
    tone: stageTone(build.stage),
    meta: shipMeta,
    sharedWith: [],
    logsHere: 0,
    logsTotal: 0,
  }
  const phaseMap = new Map<string, TraceCard[]>()
  for (const row of roadmap) {
    const phase = row.phase ?? UNPHASED
    const meta: string[] = [row.status ?? "Backlog"]
    if (row.testStatus) meta.push(row.testStatus)
    if (row.priority) meta.push(row.priority.split(" · ")[0])
    const card: TraceCard = {
      key: keyOf("roadmap", row.id),
      rowId: row.id,
      kind: "roadmap",
      title: row.title || "Untitled",
      date: dayOf(row.targetDate),
      agent: null,
      tone: roadmapTone(row),
      meta,
      sharedWith: [],
      logsHere: 0,
      logsTotal: 0,
    }
    phaseMap.set(phase, [...(phaseMap.get(phase) ?? []), card])
  }
  const phases: PhaseGroup[] = [...PHASES, UNPHASED]
    .filter((phase) => phaseMap.has(phase))
    .map((phase) => ({ phase, cards: phaseMap.get(phase) ?? [] }))
  for (const [phase, cards] of phaseMap) {
    if (!PHASES.includes(phase) && phase !== UNPHASED) phases.push({ phase, cards })
  }

  // Edges, only along real relations.
  const edges: TraceEdge[] = []
  for (const log of logs) {
    for (const id of log.documentIds ?? []) {
      if (contextIds.has(id)) edges.push({ from: keyOf("document", id), to: keyOf("log", log.id), kind: "informs" })
    }
    for (const id of log.skillIds ?? []) {
      if (skillIds.has(id)) edges.push({ from: keyOf("log", log.id), to: keyOf("skill", id), kind: "uses" })
    }
  }
  for (const lesson of lessonRows) {
    for (const id of lesson.skillIds ?? []) {
      if (skillIds.has(id)) edges.push({ from: keyOf("skill", id), to: keyOf("lesson", lesson.id), kind: "corrects" })
    }
  }
  for (const id of skillIds) {
    for (const lessonId of skillById.get(id)?.lessonIds ?? []) {
      const edge = { from: keyOf("skill", id), to: keyOf("lesson", lessonId), kind: "corrects" as const }
      if (lessonRows.some((row) => row.id === lessonId) && !edges.some((e) => e.from === edge.from && e.to === edge.to)) {
        edges.push(edge)
      }
    }
  }
  for (const row of roadmap) {
    if (row.status === DONE && row.verification) {
      edges.push({ from: keyOf("roadmap", row.id), to: ship.key, kind: "verifies" })
    }
  }

  // Junctions and the builds on the other side.
  const junctions = [...context, ...skills]
    .filter((card) => card.sharedWith.length > 0)
    .sort((a, b) => b.sharedWith.length - a.sharedWith.length || b.logsHere - a.logsHere)
  const sharedMap = new Map<string, SharedBuild>()
  for (const card of junctions) {
    for (const id of card.sharedWith) {
      const other = buildById.get(id)
      if (!other) continue
      const entry = sharedMap.get(id) ?? { build: other, via: [] }
      entry.via.push({ key: card.key, title: card.title, kind: card.kind === "skill" ? "skill" : "document" })
      sharedMap.set(id, entry)
    }
  }
  const shared = [...sharedMap.values()].sort(
    (a, b) => b.via.length - a.via.length || a.build.title.localeCompare(b.build.title),
  )

  // Timeline.
  const timeline: TimelinePoint[] = []
  for (const lane of work) {
    for (const card of lane.cards) {
      if (card.date) timeline.push({ key: card.key, date: card.date, agent: lane.agent, kind: "log" })
    }
  }
  for (const card of context) {
    if (card.date) timeline.push({ key: card.key, date: card.date, agent: card.agent ?? NO_AGENT, kind: "document" })
  }
  for (const group of phases) {
    for (const card of group.cards) {
      if (card.date) timeline.push({ key: card.key, date: card.date, agent: "Roadmap", kind: "roadmap" })
    }
  }
  timeline.sort((a, b) => a.date.localeCompare(b.date))

  const dates = timeline.map((point) => point.date)
  const impact: Impact = {
    logs: logs.length,
    documents: context.length,
    roadmap: roadmap.length,
    done: roadmap.filter((row) => row.status === DONE).length,
    blocked:
      roadmap.filter((row) => row.status === "Blocked").length +
      logs.filter((row) => row.status === "Blocked").length,
    skills: skills.length,
    lessons: lessons.length,
    agents: work.length,
    junctions: junctions.length,
    sharedBuilds: shared.length,
    first: dates[0] ?? null,
    last: dates[dates.length - 1] ?? null,
  }

  return { build, context, work, skills, lessons, ship, phases, edges, junctions, shared, timeline, impact, vaultWide }
}

function rank(agent: string): number {
  const index = AGENT_ORDER.indexOf(agent)
  return index === -1 ? AGENT_ORDER.length : index
}

/** Builds grouped by stage in pipeline order, for the picker. */
export function buildsByStage(builds: BuildRow[]): Array<{ stage: string; builds: BuildRow[] }> {
  const groups = new Map<string, BuildRow[]>()
  for (const build of builds) {
    const stage = build.stage ?? "No stage"
    groups.set(stage, [...(groups.get(stage) ?? []), build])
  }
  const ordered = [...STAGES, "No stage"].filter((stage) => groups.has(stage))
  for (const stage of groups.keys()) if (!ordered.includes(stage)) ordered.push(stage)
  return ordered.map((stage) => ({
    stage,
    builds: [...(groups.get(stage) ?? [])].sort((a, b) => a.title.localeCompare(b.title)),
  }))
}

/** Default pick: the build with the most recent log, else the first live build, else the first. */
export function defaultBuild(rows: SystemRows): string | null {
  let best: { id: string; date: string } | null = null
  const known = new Set(rows.builds.map((row) => row.id))
  for (const log of rows.logs) {
    const date = dayOf(log.date)
    if (!date) continue
    for (const id of log.buildIds ?? []) {
      if (!known.has(id)) continue
      if (!best || date > best.date) best = { id, date }
    }
  }
  if (best) return best.id
  return rows.builds.find((row) => row.stage === "Live / Shipped")?.id ?? rows.builds[0]?.id ?? null
}

/** Count of logs per build, for the picker. */
export function logCounts(rows: SystemRows): Map<string, number> {
  const counts = new Map<string, number>()
  for (const log of rows.logs) {
    for (const id of log.buildIds ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

/**
 * The chain through `start`: everything upstream (walking edges backwards) plus everything
 * downstream (walking forwards). Walking both ways from every node would light up the whole
 * build through one busy document, so the two directions never mix.
 */
export function connected(start: string, edges: TraceEdge[]): Set<string> {
  const out = new Set<string>([start])
  const walk = (forward: boolean) => {
    const seen = new Set<string>([start])
    const queue = [start]
    while (queue.length) {
      const current = queue.shift() as string
      for (const edge of edges) {
        const from = forward ? edge.from : edge.to
        const to = forward ? edge.to : edge.from
        if (from !== current || seen.has(to)) continue
        seen.add(to)
        out.add(to)
        queue.push(to)
      }
    }
  }
  walk(true)
  walk(false)
  return out
}

/** Show at most `cap` cards; the rest sit behind "+n more". */
export function capCards<T>(cards: T[], expanded: boolean, cap = CARD_CAP): { shown: T[]; hidden: number } {
  if (expanded || cards.length <= cap) return { shown: cards, hidden: 0 }
  return { shown: cards.slice(0, cap), hidden: cards.length - cap }
}
