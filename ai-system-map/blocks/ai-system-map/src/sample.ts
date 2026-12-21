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
  { id: "mem-2", title: "Vault is the hub", source: "Gemini", certification: "Certified", certifiedBy: "Claude", date: "2026-12-12" },
  { id: "mem-3", title: "Finance block stays off the dashboard", source: "ChatGPT", certification: "Needs Review", certifiedBy: null, date: "2026-12-18" },
  { id: "mem-4", title: "Dial is the finance block", source: "Notion AI", certification: "Draft", certifiedBy: null, date: "2026-12-04" },
]

const skills: SkillRow[] = [
  { id: "sk-1", title: "Notion Custom Blocks", certification: "Draft", lastUpdated: "2026-12-01" },
  { id: "sk-2", title: "Marcelo Brand & Design System", certification: "Certified", lastUpdated: "2026-12-21" },
  { id: "sk-3", title: "Save to Notion Vault", certification: "Certified", lastUpdated: "2026-12-10" },
]

const lessons: LessonRow[] = [
  { id: "le-1", title: "Public names stay plain", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-20" },
  { id: "le-2", title: "Do not deploy the finance block unasked", agent: "ChatGPT", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-13" },
  { id: "le-3", title: "Keep testing in this environment", agent: "Gemini", certification: "Draft", certifiedBy: null, date: "2026-12-13" },
]

const logs: LogRow[] = [
  { id: "log-1", title: "Casa energia contrast pass", agent: "Claude", status: "Done", date: "2026-12-20" },
  { id: "log-2", title: "Finance analytics ship state", agent: "Gemini", status: "Pending Review", date: "2026-12-13" },
  { id: "log-3", title: "Custom blocks field guide", agent: "Claude", status: "Done", date: "2026-12-01" },
  { id: "log-4", title: "Roadmap gate blocked", agent: "Notion AI", status: "Blocked", date: "2026-12-19" },
]

const documents: DocumentRow[] = [
  { id: "doc-1", title: "Soul", agent: "Claude", date: "2026-12-20" },
  { id: "doc-2", title: "Custom blocks field guide", agent: "Claude", date: "2026-12-01" },
  { id: "doc-3", title: "Finance dashboard custom block", agent: "Gemini", date: "2026-12-12" },
  { id: "doc-4", title: "Brand tokens", agent: "ChatGPT", date: "2026-12-11" },
]

const builds: BuildRow[] = [
  { id: "b-1", title: "Dial", stage: "Live / Shipped", repoUrl: "https://github.com/marcelomalmeida-dev/Cursor", liveUrl: "https://mmalmeida.dev", date: "2026-12-13" },
  { id: "b-2", title: "Casa energia", stage: "Testing & QA", repoUrl: "https://github.com/marcelomalmeida-dev/Cursor", liveUrl: "https://casa-energia.vercel.app", date: "2026-12-19" },
  { id: "b-3", title: "Vault", stage: "Live / Shipped", repoUrl: null, liveUrl: "https://app.notion.com/p/40669d3ce30a810a9950db32b089c4df", date: "2026-11-22" },
  { id: "b-4", title: "Worker kit", stage: "Launch Ready", repoUrl: "https://github.com/marcelomalmeida-dev/Cursor", liveUrl: "https://github.com/marcelomalmeida-dev/Cursor/releases/tag/v0.1", date: "2026-12-08" },
]

const roadmap: RoadmapRow[] = [
  { id: "r-1", title: "Bind the seven databases", status: "In Progress", lastEdited: "2026-12-21" },
  { id: "r-2", title: "Preview the schematic", status: "Blocked", lastEdited: "2026-12-20" },
  { id: "r-3", title: "Ship the first map", status: "Passed / Done", lastEdited: "2026-12-18" },
  { id: "r-4", title: "Write the deploy note", status: "Backlog", lastEdited: "2026-12-10" },
]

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
