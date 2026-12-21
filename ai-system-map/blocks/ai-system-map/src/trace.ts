/** Pure build-trace logic. No SDK calls. */

import {
  agentLabel,
  canonicalAgent,
  dayOf,
  type BuildRow,
  type DocumentRow,
  type LessonRow,
  type LogRow,
  type RoadmapRow,
  type SkillRow,
  type SystemRows,
} from "./metrics.ts"

export const CARD_CAP = 8

export const STAGE_ORDER = [
  "Live / Shipped",
  "Launch Ready",
  "Testing & QA",
  "In Development",
  "Discovery & Context",
  "Idea",
  "Paused / Archived",
] as const

export const PHASE_ORDER = [
  "M0 · Setup",
  "MVP / Phase 1",
  "Phase 2",
  "Launch & GTM",
  "Post-Launch",
] as const

export const ACTION_ORDER = [
  "Build Milestone",
  "Fix",
  "Decision",
  "Schema Change",
  "Audit",
  "Doc Update",
] as const

const CONTEXT_TYPES = new Set(["Research", "PRD / Plan", "Architecture", "Design"])

export type TraceStageId = "context" | "plan" | "work" | "knowledge" | "ship"

export type TraceCard = {
  id: string
  pageId: string
  stage: TraceStageId
  kind: "document" | "roadmap" | "log" | "skill" | "lesson" | "ship"
  title: string
  group: string | null
  lane: string | null
  date: string | null
  meta: string
  blocked: boolean
  led: "off" | "active" | "pass" | "signal"
}

export type TraceEdge = {
  id: string
  from: string
  to: string
  tone: "wire" | "cool" | "pass" | "loop"
  dashed: boolean
}

export type TraceStage = {
  id: TraceStageId
  label: string
  empty: string
  cards: TraceCard[]
}

export type TimelinePoint = {
  id: string
  cardId: string
  kind: "log" | "document" | "roadmap"
  date: string
  agent: string
  title: string
}

export type Impact = {
  logs: number
  docs: number
  roadmap: number
  done: number
  blocked: number
  skills: number
  lessons: number
  agents: number
  from: string | null
  to: string | null
}

export type SharedBuild = {
  buildId: string
  title: string
  shares: string[]
}

export type BuildTrace = {
  buildId: string
  build: BuildRow | null
  stages: TraceStage[]
  edges: TraceEdge[]
  lanes: string[]
  timeline: TimelinePoint[]
  impact: Impact
  shared: SharedBuild[]
}

export type CardWindow = {
  cards: TraceCard[]
  hidden: number
}

function byDateDesc(a: { date: string | null }, b: { date: string | null }): number {
  return (dayOf(b.date) ?? "").localeCompare(dayOf(a.date) ?? "")
}

function includesBuild(ids: string[] | undefined, buildId: string): boolean {
  return Boolean(ids?.includes(buildId))
}

export function stageMeter(stage: string | null): { filled: number; tone: "off" | "mid" | "on" | "pass" } {
  if (stage === "Live / Shipped") return { filled: 4, tone: "pass" }
  if (stage === "Testing & QA" || stage === "Launch Ready") return { filled: 3, tone: "on" }
  if (stage === "In Development") return { filled: 2, tone: "mid" }
  if (stage === "Idea" || stage === "Discovery & Context") return { filled: 1, tone: "off" }
  return { filled: 0, tone: "off" }
}

export function groupBuilds(builds: BuildRow[]): Array<{ stage: string; builds: BuildRow[] }> {
  const buckets = new Map<string, BuildRow[]>()
  for (const stage of STAGE_ORDER) buckets.set(stage, [])
  const extra: BuildRow[] = []
  for (const build of builds) {
    const stage = build.stage ?? ""
    if (buckets.has(stage)) buckets.get(stage)!.push(build)
    else extra.push(build)
  }
  const grouped: Array<{ stage: string; builds: BuildRow[] }> = STAGE_ORDER.map((stage) => ({
    stage,
    builds: (buckets.get(stage) ?? []).slice().sort((a, b) => a.title.localeCompare(b.title)),
  })).filter((group) => group.builds.length > 0)
  if (extra.length) grouped.push({ stage: "Other", builds: extra })
  return grouped
}

export function defaultBuildId(rows: SystemRows): string | null {
  let best: { id: string; date: string } | null = null
  for (const log of rows.logs) {
    const date = dayOf(log.date)
    if (!date) continue
    for (const buildId of log.buildIds) {
      if (!best || date > best.date || (date === best.date && buildId < best.id)) {
        best = { id: buildId, date }
      }
    }
  }
  if (best && rows.builds.some((build) => build.id === best!.id)) return best.id
  return rows.builds[0]?.id ?? null
}

export function visibleCards(cards: TraceCard[], expanded: boolean): CardWindow {
  if (expanded || cards.length <= CARD_CAP) return { cards, hidden: 0 }
  return { cards: cards.slice(0, CARD_CAP), hidden: cards.length - CARD_CAP }
}

export function traceChain(startId: string, edges: TraceEdge[]): Set<string> {
  const neighbors = new Map<string, string[]>()
  const link = (from: string, to: string) => {
    neighbors.set(from, [...(neighbors.get(from) ?? []), to])
  }
  for (const edge of edges) {
    link(edge.from, edge.to)
    link(edge.to, edge.from)
  }
  const chain = new Set<string>([startId])
  const walk = (id: string) => {
    for (const other of neighbors.get(id) ?? []) {
      if (chain.has(other)) continue
      chain.add(other)
      walk(other)
    }
  }
  walk(startId)
  return chain
}

function ledFor(blocked: boolean, pass: boolean): TraceCard["led"] {
  if (blocked) return "signal"
  if (pass) return "pass"
  return "active"
}

function orderIndex(order: readonly string[], value: string | null): number {
  const index = order.indexOf(value ?? "")
  return index === -1 ? order.length : index
}

export function buildTrace(buildId: string, rows: SystemRows): BuildTrace {
  const build = rows.builds.find((row) => row.id === buildId) ?? null
  const logs = rows.logs
    .filter((log) => includesBuild(log.buildIds, buildId))
    .slice()
    .sort(byDateDesc)
  const documents = rows.documents.filter((doc) => includesBuild(doc.buildIds, buildId))
  const roadmap = rows.roadmap.filter((item) => includesBuild(item.buildIds, buildId))

  const contextDocs = documents.filter((doc) => CONTEXT_TYPES.has(doc.type ?? ""))
  const plan = roadmap.slice().sort((a, b) => {
    const phase = orderIndex(PHASE_ORDER, a.phase) - orderIndex(PHASE_ORDER, b.phase)
    if (phase !== 0) return phase
    return a.title.localeCompare(b.title)
  })

  const skillIds = new Set(logs.flatMap((log) => log.skillIds))
  const skills = rows.skills.filter((skill) => skillIds.has(skill.id))
  const lessons = rows.lessons.filter((lesson) => lesson.skillIds.some((id) => skillIds.has(id)))
  const logDocIds = new Set(logs.flatMap((log) => log.documentIds))
  const knowledgeDocs = rows.documents.filter(
    (doc) => logDocIds.has(doc.id) && !CONTEXT_TYPES.has(doc.type ?? ""),
  )

  const shipItems = roadmap.filter(
    (item) => item.status === "Passed / Done" && Boolean(item.verification?.trim()),
  )

  const contextCards = contextDocs.map((doc) => documentCard(doc, "context"))
  const planCards = plan.map((item) => roadmapCard(item, "plan"))
  const workCards = logs.map((log) => logCard(log))
  const knowledgeCards = [
    ...skills.map((skill) => skillCard(skill)),
    ...lessons.map((lesson) => lessonCard(lesson)),
    ...knowledgeDocs.map((doc) => documentCard(doc, "knowledge")),
  ]
  const shipCards: TraceCard[] = []
  if (build) {
    shipCards.push({
      id: `ship:${build.id}`,
      pageId: build.id,
      stage: "ship",
      kind: "ship",
      title: build.title,
      group: null,
      lane: null,
      date: build.releaseTarget,
      meta: [
        build.stage,
        build.repoUrl,
        build.liveUrl,
        build.releaseTarget ? `Release ${build.releaseTarget}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      blocked: false,
      led: build.stage === "Live / Shipped" ? "pass" : "active",
    })
  }
  for (const item of shipItems) shipCards.push(roadmapCard(item, "ship"))

  const stages: TraceStage[] = [
    { id: "context", label: "01 Context", empty: "No context documents yet", cards: contextCards },
    { id: "plan", label: "02 Plan", empty: "No roadmap items yet", cards: planCards },
    { id: "work", label: "03 Work", empty: "No logs yet", cards: workCards },
    { id: "knowledge", label: "04 Knowledge", empty: "No skills or lessons yet", cards: knowledgeCards },
    { id: "ship", label: "05 Ship", empty: "No ship record yet", cards: shipCards },
  ]

  const cardIds = new Set(stages.flatMap((stage) => stage.cards.map((card) => card.id)))
  const edges: TraceEdge[] = []
  const add = (edge: TraceEdge) => {
    if (cardIds.has(edge.from) && cardIds.has(edge.to)) edges.push(edge)
  }

  for (const log of logs) {
    for (const docId of log.documentIds) {
      const doc = rows.documents.find((row) => row.id === docId)
      if (!doc) continue
      const target = CONTEXT_TYPES.has(doc.type ?? "")
        ? contextCards.find((card) => card.pageId === docId)
        : knowledgeCards.find((card) => card.pageId === docId && card.kind === "document")
      if (!target) continue
      add({
        id: `log-doc:${log.id}:${docId}`,
        from: `log:${log.id}`,
        to: target.id,
        tone: "wire",
        dashed: false,
      })
    }
    for (const skillId of log.skillIds) {
      add({
        id: `log-skill:${log.id}:${skillId}`,
        from: `log:${log.id}`,
        to: `skill:${skillId}`,
        tone: "cool",
        dashed: false,
      })
    }
  }

  for (const skill of skills) {
    for (const lesson of lessons) {
      if (!lesson.skillIds.includes(skill.id)) continue
      add({
        id: `skill-lesson:${skill.id}:${lesson.id}`,
        from: `skill:${skill.id}`,
        to: `lesson:${lesson.id}`,
        tone: "pass",
        dashed: false,
      })
      const lessonDay = dayOf(lesson.date)
      const skillDay = dayOf(skill.lastUpdated)
      if (lessonDay && skillDay && lessonDay > skillDay) {
        add({
          id: `lesson-skill:${lesson.id}:${skill.id}`,
          from: `lesson:${lesson.id}`,
          to: `skill:${skill.id}`,
          tone: "loop",
          dashed: true,
        })
      }
    }
  }

  for (const item of shipItems) {
    add({
      id: `road-ship:${item.id}`,
      from: `roadmap:${item.id}`,
      to: `ship:${buildId}`,
      tone: "pass",
      dashed: false,
    })
  }

  const lanes = [...new Set(logs.map((log) => agentLabel(canonicalAgent(log.agent))))].sort((a, b) =>
    a.localeCompare(b),
  )

  const timeline: TimelinePoint[] = []
  for (const log of logs) {
    const date = dayOf(log.date)
    if (!date) continue
    timeline.push({
      id: `tl-log:${log.id}`,
      cardId: `log:${log.id}`,
      kind: "log",
      date,
      agent: agentLabel(canonicalAgent(log.agent)),
      title: log.title,
    })
  }
  for (const doc of documents) {
    const date = dayOf(doc.date)
    if (!date) continue
    const card = [...contextCards, ...knowledgeCards].find((item) => item.pageId === doc.id)
    if (!card) continue
    timeline.push({
      id: `tl-doc:${doc.id}`,
      cardId: card.id,
      kind: "document",
      date,
      agent: agentLabel(canonicalAgent(doc.agent)),
      title: doc.title,
    })
  }
  for (const item of roadmap) {
    const date = dayOf(item.targetDate)
    if (!date) continue
    timeline.push({
      id: `tl-road:${item.id}`,
      cardId: `roadmap:${item.id}`,
      kind: "roadmap",
      date,
      agent: "Roadmap",
      title: item.title,
    })
  }
  timeline.sort((a, b) => a.date.localeCompare(b.date))

  const agents = new Set(logs.map((log) => canonicalAgent(log.agent)).filter(Boolean))
  const dates = timeline.map((point) => point.date)
  const impact: Impact = {
    logs: logs.length,
    docs: documents.length,
    roadmap: roadmap.length,
    done: roadmap.filter((item) => item.status === "Passed / Done").length,
    blocked: roadmap.filter((item) => item.status === "Blocked").length,
    skills: skills.length,
    lessons: lessons.length,
    agents: agents.size,
    from: dates[0] ?? null,
    to: dates[dates.length - 1] ?? null,
  }

  return {
    buildId,
    build,
    stages,
    edges,
    lanes,
    timeline,
    impact,
    shared: sharedBuilds(buildId, rows, skillIds, documents, logs),
  }
}

function sharedBuilds(
  buildId: string,
  rows: SystemRows,
  skillIds: Set<string>,
  documents: DocumentRow[],
  logs: LogRow[],
): SharedBuild[] {
  const shares = new Map<string, Set<string>>()
  const note = (otherId: string, label: string) => {
    if (!otherId || otherId === buildId) return
    const set = shares.get(otherId) ?? new Set<string>()
    set.add(label)
    shares.set(otherId, set)
  }

  for (const skillId of skillIds) {
    const skill = rows.skills.find((row) => row.id === skillId)
    for (const log of rows.logs) {
      if (!log.skillIds.includes(skillId)) continue
      for (const other of log.buildIds) note(other, skill ? `Skill ${skill.title}` : "Skill")
    }
  }

  for (const doc of documents) {
    if (doc.buildIds.length < 2) continue
    for (const other of doc.buildIds) note(other, `Document ${doc.title}`)
  }

  for (const log of logs) {
    if (log.buildIds.length < 2) continue
    for (const other of log.buildIds) note(other, `Log ${log.title}`)
  }

  for (const log of rows.logs) {
    const docIds = log.documentIds
    if (docIds.length === 0) continue
    const linkedBuilds = new Set<string>(log.buildIds)
    for (const docId of docIds) {
      const doc = rows.documents.find((row) => row.id === docId)
      for (const other of doc?.buildIds ?? []) linkedBuilds.add(other)
    }
    if (linkedBuilds.size < 2 || !linkedBuilds.has(buildId)) continue
    for (const other of linkedBuilds) {
      const doc = rows.documents.find((row) => docIds.includes(row.id))
      note(other, doc ? `Document ${doc.title}` : `Log ${log.title}`)
    }
  }

  return [...shares.entries()]
    .map(([id, labels]) => ({
      buildId: id,
      title: rows.builds.find((build) => build.id === id)?.title ?? id,
      shares: [...labels],
    }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

function documentCard(doc: DocumentRow, stage: "context" | "knowledge"): TraceCard {
  return {
    id: `${stage === "context" ? "context" : "kdoc"}:${doc.id}`,
    pageId: doc.id,
    stage,
    kind: "document",
    title: doc.title,
    group: doc.type,
    lane: null,
    date: dayOf(doc.date),
    meta: [doc.type, dayOf(doc.date)].filter(Boolean).join(" · "),
    blocked: false,
    led: "active",
  }
}

function roadmapCard(item: RoadmapRow, stage: "plan" | "ship"): TraceCard {
  const blocked = item.status === "Blocked"
  const pass = item.status === "Passed / Done"
  return {
    id: stage === "ship" ? `ship-road:${item.id}` : `roadmap:${item.id}`,
    pageId: item.id,
    stage,
    kind: "roadmap",
    title: item.title,
    group: item.phase,
    lane: null,
    date: dayOf(item.targetDate),
    meta: [item.status, item.testStatus, item.priority].filter(Boolean).join(" · "),
    blocked,
    led: ledFor(blocked, pass),
  }
}

function logCard(log: LogRow): TraceCard {
  const blocked = log.status === "Blocked"
  return {
    id: `log:${log.id}`,
    pageId: log.id,
    stage: "work",
    kind: "log",
    title: log.title,
    group: log.action,
    lane: agentLabel(canonicalAgent(log.agent)),
    date: dayOf(log.date),
    meta: [dayOf(log.date), agentLabel(canonicalAgent(log.agent)), log.status].filter(Boolean).join(" · "),
    blocked,
    led: ledFor(blocked, log.status === "Done"),
  }
}

function skillCard(skill: SkillRow): TraceCard {
  return {
    id: `skill:${skill.id}`,
    pageId: skill.id,
    stage: "knowledge",
    kind: "skill",
    title: skill.title,
    group: "Skill",
    lane: null,
    date: dayOf(skill.lastUpdated),
    meta: [skill.version, skill.certification].filter(Boolean).join(" · "),
    blocked: false,
    led: skill.certification === "Certified" ? "pass" : "active",
  }
}

function lessonCard(lesson: LessonRow): TraceCard {
  return {
    id: `lesson:${lesson.id}`,
    pageId: lesson.id,
    stage: "knowledge",
    kind: "lesson",
    title: lesson.title,
    group: "Lesson",
    lane: null,
    date: dayOf(lesson.date),
    meta: [lesson.certification, lesson.enforcedBy].filter(Boolean).join(" · "),
    blocked: false,
    led: lesson.certification === "Certified" ? "pass" : "active",
  }
}

export function impactLine(impact: Impact): string {
  const span = impact.from && impact.to ? `${impact.from} → ${impact.to}` : "No dates"
  return [
    `${impact.logs} logs`,
    `${impact.docs} docs`,
    `${impact.roadmap} roadmap items (${impact.done} done, ${impact.blocked} blocked)`,
    `${impact.skills} skills`,
    `${impact.lessons} lessons`,
    `${impact.agents} agents`,
    span,
  ].join(" · ")
}

/** Sort helper used by the work column: action order, then newest first. */
export function sortWorkCards(cards: TraceCard[]): TraceCard[] {
  return cards.slice().sort((a, b) => {
    const action = orderIndex(ACTION_ORDER, a.group) - orderIndex(ACTION_ORDER, b.group)
    if (action !== 0) return action
    return (b.date ?? "").localeCompare(a.date ?? "")
  })
}
