import type { SystemData } from "./useSystemData"
import type {
  BuildRow,
  DocumentRow,
  LessonRow,
  LogRow,
  MemoryRow,
  RoadmapRow,
  SkillRow,
} from "./metrics"

function ready<T>(rows: T[]): SystemData[keyof SystemData] {
  return { rows, total: rows.length, capped: false, status: "ready" } as SystemData[keyof SystemData]
}

const memories: MemoryRow[] = [
  { id: "mem-1", title: "Prefers no emojis", source: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-20" },
  { id: "mem-2", title: "Vault is the hub", source: "Antigravity", certification: "Certified", certifiedBy: "Claude", date: "2026-12-12" },
  { id: "mem-3", title: "Finance block stays off the dashboard", source: "ChatGPT", certification: "Needs Review", certifiedBy: null, date: "2026-12-18" },
  { id: "mem-4", title: "Dial is the finance block", source: "Notion AI", certification: "Draft", certifiedBy: null, date: "2026-12-04" },
  { id: "mem-5", title: "Other agents share the vault", source: "Other", certification: "Draft", certifiedBy: null, date: "2026-12-08" },
]

const skills: SkillRow[] = [
  { id: "sk-blocks", title: "Notion Custom Blocks", certification: "Draft", lastUpdated: "2026-12-01", version: "v1.0", lessonIds: ["le-bind"] },
  { id: "sk-brand", title: "Marcelo Brand & Design System", certification: "Certified", lastUpdated: "2026-12-10", version: "v1.2", lessonIds: ["le-brand"] },
  { id: "sk-save", title: "Save to Notion Vault", certification: "Certified", lastUpdated: "2026-12-10", version: "v1.7", lessonIds: [] },
]

const lessons: LessonRow[] = [
  { id: "le-brand", title: "Brand tokens stay on the block", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-20", skillIds: ["sk-brand"], enforcedBy: "Skill" },
  { id: "le-bind", title: "Bind databases before calling a block done", agent: "Other", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-13", skillIds: ["sk-blocks"], enforcedBy: "Check" },
  { id: "le-old", title: "Keep testing on the test page", agent: "Gemini", certification: "Draft", certifiedBy: null, date: "2026-12-04", skillIds: ["sk-blocks"], enforcedBy: "Prose" },
]

const builds: BuildRow[] = [
  {
    id: "interlock",
    title: "Interlock · agent-interlocks",
    stage: "In Development",
    repoUrl: "https://github.com/marcelomalmeida-dev/Cursor",
    liveUrl: null,
    date: "2026-11-22",
    description: "Stops an agent from writing when the contract is wrong.",
    nextMilestone: "Close the blocked roadmap gate",
    releaseTarget: null,
  },
  {
    id: "panel",
    title: "Panel · ai-system-map",
    stage: "Testing & QA",
    repoUrl: "https://github.com/marcelomalmeida-dev/Cursor",
    liveUrl: "https://app.notion.com/p/43d69d3ce30a81339a65c3921b2c9858",
    date: "2026-12-21",
    description: "A read-only chart of one build's work.",
    nextMilestone: "Review the build trace on the test page",
    releaseTarget: "2026-12-28",
  },
  {
    id: "dial",
    title: "Dial · finance-analytics",
    stage: "Live / Shipped",
    repoUrl: "https://github.com/marcelomalmeida-dev/Cursor",
    liveUrl: "https://mmalmeida.dev",
    date: "2026-12-13",
    description: "Shows the finance cut for the period you pick.",
    nextMilestone: null,
    releaseTarget: "2026-12-13",
  },
  {
    id: "casa",
    title: "Casa energia",
    stage: "Launch Ready",
    repoUrl: "https://github.com/marcelomalmeida-dev/Cursor",
    liveUrl: "https://casa-energia.vercel.app",
    date: "2026-12-19",
    description: "Household energy block.",
    nextMilestone: null,
    releaseTarget: null,
  },
]

const documents: DocumentRow[] = [
  { id: "doc-plan", title: "Interlock plan", agent: "Claude", date: "2026-11-24", type: "PRD / Plan", buildIds: ["interlock"] },
  { id: "doc-research", title: "Contract research", agent: "Gemini", date: "2026-11-22", type: "Research", buildIds: ["interlock", "panel"] },
  { id: "doc-arch", title: "Panel architecture", agent: "Claude", date: "2026-12-18", type: "Architecture", buildIds: ["panel"] },
  { id: "doc-report", title: "Interlock eval", agent: "ChatGPT", date: "2026-12-12", type: "Eval / QA Report", buildIds: ["interlock"] },
  { id: "doc-panel-note", title: "Panel preview notes", agent: "Claude", date: "2026-12-20", type: "Doc", buildIds: ["panel"] },
  { id: "doc-soul", title: "Soul", agent: "Claude", date: "2026-12-20", type: "Doc", buildIds: [] },
]

const FILL_AGENTS = ["Claude", "Gemini", "ChatGPT", "Other", "Notion AI"]
const FILL_ACTIONS = ["Build Milestone", "Fix", "Decision", "Schema Change", "Audit", "Doc Update"]

function fillLogs(prefix: string, buildId: string, count: number, start: string, end: string): LogRow[] {
  const from = Date.parse(`${start}T00:00:00Z`)
  const to = Date.parse(`${end}T00:00:00Z`)
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(from + Math.round(((to - from) * index) / Math.max(count - 1, 1)))
      .toISOString()
      .slice(0, 10)
    return log(
      `${prefix}${index + 1}`,
      `${buildId} note ${index + 1}`,
      FILL_AGENTS[index % FILL_AGENTS.length],
      "Done",
      day,
      FILL_ACTIONS[index % FILL_ACTIONS.length],
      [buildId],
      [],
      [],
    )
  })
}

const logs: LogRow[] = [
  log("log-i1", "Opened the interlock contract", "Claude", "Done", "2026-12-11", "Build Milestone", ["interlock"], ["sk-blocks"], ["doc-plan"]),
  log("log-i2", "Recorded the research note", "Gemini", "Done", "2026-12-12", "Doc Update", ["interlock"], [], ["doc-research"]),
  log("log-i3", "Chose the fail-closed rule", "Claude", "Done", "2026-12-13", "Decision", ["interlock"], ["sk-blocks"], []),
  log("log-i4", "Fixed the empty refresh", "ChatGPT", "Done", "2026-12-14", "Fix", ["interlock"], [], []),
  log("log-i5", "Audited the write path", "Notion AI", "Done", "2026-12-15", "Audit", ["interlock"], ["sk-save"], []),
  log("log-i6", "Blocked on the missing gate", "Other", "Blocked", "2026-12-16", "Fix", ["interlock"], [], []),
  log("log-i7", "Moved the schema", "Claude", "Done", "2026-12-17", "Schema Change", ["interlock"], [], ["doc-report"]),
  log("log-i8", "Second milestone", "Claude", "Done", "2026-12-18", "Build Milestone", ["interlock"], ["sk-brand"], []),
  log("log-i9", "Third fix", "Gemini", "Pending Review", "2026-12-19", "Fix", ["interlock"], [], []),
  log("log-i10", "Shared the brand skill", "Claude", "Done", "2026-12-20", "Doc Update", ["interlock", "panel"], ["sk-brand"], ["doc-research"]),
  ...fillLogs("log-if", "interlock", 47, "2026-11-22", "2026-12-10"),
  log("log-p1", "Drew the first schematic", "Claude", "Done", "2026-12-19", "Build Milestone", ["panel"], ["sk-blocks"], ["doc-arch"]),
  log("log-p2", "Wrote the preview notes", "Other", "Done", "2026-12-20", "Doc Update", ["panel"], ["sk-brand"], ["doc-panel-note"]),
  log("log-p3", "Checked the brand tokens", "Gemini", "Done", "2026-12-21", "Audit", ["panel"], ["sk-brand"], []),
  ...fillLogs("log-pf", "panel", 31, "2026-12-01", "2026-12-18"),
  log("log-d1", "Shipped Dial", "Claude", "Done", "2026-12-13", "Build Milestone", ["dial"], ["sk-save"], []),
]

const roadmap: RoadmapRow[] = [
  road("r-setup", "Scaffold the worker", "interlock", "Passed / Done", "M0 · Setup", "2026-11-24", "PR 9", "E2E / Live Passing", "P1 · Core"),
  road("r-mvp", "Fail closed on a bad contract", "interlock", "In Progress", "MVP / Phase 1", "2026-12-18", null, "Untested", "P1 · Core"),
  road("r-block", "Close the blocked gate", "interlock", "Blocked", "MVP / Phase 1", "2026-12-20", null, "Failing", "P0 · Blocker"),
  road("r-panel", "Preview the build trace", "panel", "Passed / Done", "Launch & GTM", "2026-12-21", "media/trace-light.png", "Unit / Fake Passing", "P1 · Core"),
  road("r-panel-open", "Review on the test page", "panel", "In Progress", "Launch & GTM", null, null, "Untested", "P2 · Nice to have"),
]

function log(
  id: string,
  title: string,
  agent: string,
  status: string,
  date: string,
  action: string,
  buildIds: string[],
  skillIds: string[],
  documentIds: string[],
): LogRow {
  return { id, title, agent, status, date, action, buildIds, skillIds, documentIds }
}

function road(
  id: string,
  title: string,
  buildId: string,
  status: string,
  phase: string,
  targetDate: string | null,
  verification: string | null,
  testStatus: string,
  priority: string,
): RoadmapRow {
  return {
    id,
    title,
    status,
    lastEdited: targetDate,
    buildIds: [buildId],
    phase,
    targetDate,
    verification,
    testStatus,
    priority,
    category: "Build",
  }
}

export function sampleSystemData(): SystemData {
  return {
    memories: ready(memories) as SystemData["memories"],
    skills: ready(skills) as SystemData["skills"],
    lessons: ready(lessons) as SystemData["lessons"],
    logs: ready(logs) as SystemData["logs"],
    documents: ready(documents) as SystemData["documents"],
    builds: ready(builds) as SystemData["builds"],
    roadmap: ready(roadmap) as SystemData["roadmap"],
  }
}

export function sampleRows() {
  return {
    memories,
    skills,
    lessons,
    logs,
    documents,
    builds,
    roadmap,
  }
}
