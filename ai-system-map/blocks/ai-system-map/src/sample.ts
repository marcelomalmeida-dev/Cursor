/**
 * Preview data shaped like the live Vault: builds share documents and skills, logs link
 * several builds, Junction has Vault-wide logs with no build, one roadmap item is blocked
 * and one skill needs review. Titles are illustrative, not copied from the workspace.
 */
import type { SystemData } from "./useSystemData"
import type {
  BuildRow,
  DocumentRow,
  LessonRow,
  PostRow,
  LogRow,
  MemoryRow,
  RoadmapRow,
  SkillRow,
} from "./metrics"

function ready<T>(rows: T[]) {
  return { rows, total: rows.length, capped: false, status: "ready" as const }
}

const B = {
  junction: "b-junction",
  interlock: "b-interlock",
  panel: "b-panel",
  dial: "b-dial",
  kit: "b-kit",
  gauge: "b-gauge",
  watchdog: "b-watchdog",
  moss: "b-moss",
  relay: "b-relay",
  idea: "b-idea",
}

const builds: BuildRow[] = [
  { id: B.junction, title: "Junction · Notion Vault", stage: "Live / Shipped", type: "Template / Playbook", repoUrl: null, liveUrl: "https://mmalmeida.dev/builds/notion-vault", date: "2026-11-22", description: "Shared memory, skills and lessons for every agent, with one operating guide.", nextMilestone: "Certification review pass" },
  { id: B.interlock, title: "Interlock · agent-interlocks", stage: "In Development", type: "Automation / Skill", repoUrl: "https://github.com/marcelomalmeida-dev/agent-interlocks", liveUrl: null, date: "2026-12-10", description: "Human-gated writes for agents: four rules, an audit command and a Notion backend.", nextMilestone: "GitHub adapter behind the same rules" },
  { id: B.panel, title: "Panel · Personal site", stage: "Live / Shipped", type: "SaaS / Web App", repoUrl: "https://github.com/marcelomalmeida-dev/mmalmeida.dev", liveUrl: "https://mmalmeida.dev", date: "2026-12-01", description: "Personal site with builds, writing and agent endpoints.", nextMilestone: "Tasks 1-7 shipped (PR #4 ab214b8, PR #5 e79a05d, junction-starter renamed and private at 8f66c97). Unlocked preview: https://mmalmeida-gxtpqnz4g-marcelo21almeida-4171.vercel.app. Remaining (Task 8): flip SITE_COMING_SOON to false, run iPhone/Safari + production curl checks, publish junction-starter." },
  { id: B.dial, title: "Dial · Finance analytics", stage: "Testing & QA", type: "Automation / Skill", repoUrl: "https://github.com/marcelomalmeida-dev/Cursor", liveUrl: "https://app.notion.com/p/43469d3ce30a81a8b624f3f2747f8b07", date: "2026-12-12", description: "Budget-first finance block inside Notion." },
  { id: B.kit, title: "Personal AI OS Kit", stage: "In Development", type: "Template / Playbook", repoUrl: "https://github.com/marcelomalmeida-dev/personal-ai-os-kit", liveUrl: null, date: "2026-12-06" },
  { id: B.gauge, title: "Gauge · skill-eval", stage: "Discovery & Context", type: "CLI / Dev Tool", repoUrl: null, liveUrl: null, date: "2026-11-24" },
  { id: B.watchdog, title: "Watchdog · Rollout Tune-up", stage: "Discovery & Context", type: "CLI / Dev Tool", repoUrl: null, liveUrl: null, date: "2026-11-24" },
  { id: B.moss, title: "Moss Kids", stage: "Live / Shipped", type: "SaaS / Web App", repoUrl: "https://github.com/pika2112/moss-kids", liveUrl: "https://moss-kids.vercel.app", date: "2026-11-26" },
  { id: B.relay, title: "Relay · Sistema de Chamadas", stage: "Live / Shipped", type: "SaaS / Web App", repoUrl: "https://github.com/marcelomalmeida-dev/GPT", liveUrl: "https://github.com/marcelomalmeida-dev/GPT/releases/tag/v3.0.0-generico", date: "2026-12-02" },
  { id: B.idea, title: "Agent-Ready Site Check", stage: "Idea", type: "Assessment / Tool", repoUrl: null, liveUrl: null, date: "2026-12-02" },
]

const skills: SkillRow[] = [
  { id: "sk-save", title: "Save to Notion Vault and Product Studio", certification: "Draft", lastUpdated: "2026-12-06", version: "v1.7", lessonIds: ["le-icons"] },
  { id: "sk-blocks", title: "Notion Custom Blocks", certification: "Draft", lastUpdated: "2026-12-01", version: "v1.0", lessonIds: ["le-deploy", "le-dashboard"] },
  { id: "sk-brand", title: "Marcelo Brand & Design System", certification: "Needs Review", lastUpdated: "2026-12-21", version: "v1.2", lessonIds: ["le-public"] },
  { id: "sk-bloat", title: "Remove AI bloat from text", certification: "Certified", lastUpdated: "2026-12-10", version: "v2.1", lessonIds: [] },
  { id: "sk-audit", title: "Audit Notion workspace health", certification: "Draft", lastUpdated: "2026-12-10", version: "v1.2", lessonIds: [] },
  { id: "sk-schema", title: "Design a new Notion database (schema-first)", certification: "Certified", lastUpdated: "2026-11-20", version: "v1.0", lessonIds: [] },
]

const lessons: LessonRow[] = [
  { id: "le-icons", title: "Every core database page gets its blue icon", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-06", enforcedBy: "Check", skillIds: ["sk-save"] },
  { id: "le-deploy", title: "Update an existing worker with plain deploy, never --name", agent: "Grok Build", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-13", enforcedBy: "Skill", skillIds: ["sk-blocks"] },
  { id: "le-dashboard", title: "Never put the finance block on the dashboard unasked", agent: "Grok Build", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-13", enforcedBy: "Prose", skillIds: ["sk-blocks"] },
  { id: "le-public", title: "Keep internal method labels out of public copy", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-10", enforcedBy: "Prose", skillIds: ["sk-brand"] },
]

const documents: DocumentRow[] = [
  { id: "d-soul", title: "Soul", agent: "Claude", date: "2026-12-20", type: "Doc", buildIds: [B.junction] },
  { id: "d-naming", title: "Build naming system", agent: "Claude", date: "2026-12-20", type: "Architecture", buildIds: [B.junction, B.panel, B.interlock] },
  { id: "d-brand", title: "Brand & Design System: Reference & Tokens", agent: "Gemini", date: "2026-12-11", type: "Design", buildIds: [B.panel] },
  { id: "d-guide", title: "Custom blocks field guide", agent: "Claude", date: "2026-12-01", type: "Architecture", buildIds: [B.dial] },
  { id: "d-interlock-spec", title: "agent-interlocks: control suite design", agent: "Claude", date: "2026-12-10", type: "PRD / Plan", buildIds: [B.interlock] },
  { id: "d-ontology", title: "ontology-contract build prompt", agent: "Claude", date: "2026-12-10", type: "PRD / Plan", buildIds: [B.interlock] },
  { id: "d-skillset", title: "Plan: public skill set for traction", agent: "Claude", date: "2026-12-10", type: "PRD / Plan", buildIds: [B.panel, B.interlock] },
  { id: "d-research", title: "Research: agent practice mapped to builds", agent: "Claude", date: "2026-12-10", type: "Research", buildIds: [B.gauge, B.watchdog, B.kit, B.interlock] },
  { id: "d-site-design", title: "Personal site design document", agent: "Claude", date: "2026-12-01", type: "Design", buildIds: [B.panel] },
  { id: "d-kit-blueprint", title: "Kit blueprint and templates", agent: "Gemini", date: "2026-12-06", type: "Template", buildIds: [B.kit] },
  { id: "d-finance-spec", title: "Finance block decisions", agent: "Claude", date: "2026-12-12", type: "Doc", buildIds: [B.dial] },
]

let n = 0
function log(
  title: string,
  date: string | null,
  agent: string,
  action: string,
  status: string,
  buildIds: string[],
  extra: { skillIds?: string[]; documentIds?: string[]; system?: string } = {},
): LogRow {
  n += 1
  return {
    id: `log-${n}`,
    title,
    date,
    agent,
    action,
    status,
    system: extra.system ?? (buildIds.length ? "Builds & AI" : "Docs & Vault"),
    buildIds,
    skillIds: extra.skillIds ?? [],
    documentIds: extra.documentIds ?? [],
  }
}

const logs: LogRow[] = [
  log("agent-interlocks: name chosen and audit command added", "2026-12-10", "Claude", "Decision", "Done", [B.interlock], { documentIds: ["d-interlock-spec", "d-ontology"] }),
  log("Design: control suite and ontology-contract prompt", "2026-12-10", "Claude", "Decision", "Done", [B.panel, B.interlock], { documentIds: ["d-interlock-spec", "d-skillset"] }),
  log("Prompt v3: backend-neutral core, Notion default", "2026-12-10", "Claude", "Decision", "Done", [B.interlock], { documentIds: ["d-ontology", "d-interlock-spec"] }),
  log("Prompt v3.1: failure-first pitch and four-rule surface", "2026-12-10", "Claude", "Doc Update", "Done", [B.interlock], { documentIds: ["d-ontology"], skillIds: ["sk-bloat"] }),
  log("Build entry and Roadmap created", "2026-12-10", "Claude", "Build Milestone", "Done", [B.interlock], { documentIds: ["d-interlock-spec"], skillIds: ["sk-save"] }),
  log("Research takeaways applied to build plans", "2026-12-10", "Claude", "Doc Update", "Done", [B.interlock, B.gauge, B.watchdog, B.kit], { documentIds: ["d-research"] }),
  log("Audit command ships with JSON output", "2026-12-14", "Claude", "Build Milestone", "Done", [B.interlock], { skillIds: ["sk-audit"] }),
  log("Notion backend: approval queue schema", "2026-12-15", "Claude", "Schema Change", "Done", [B.interlock], { skillIds: ["sk-schema", "sk-save"] }),
  log("GitHub adapter blocked on token scopes", "2026-12-18", "Claude", "Fix", "Blocked", [B.interlock]),
  log("Interlock renamed under the naming system", "2026-12-20", "Claude", "Decision", "Done", [B.interlock, B.panel, B.junction], { documentIds: ["d-naming"], skillIds: ["sk-brand"] }),
  log("README pass with plain examples", "2026-12-19", "ChatGPT", "Doc Update", "Pending Review", [B.interlock], { skillIds: ["sk-bloat"] }),
  log("Example audits for three workspaces", "2026-12-16", "ChatGPT", "Doc Update", "Done", [B.interlock]),
  log("Rule surface diagram for the site", "2026-12-17", "Gemini", "Doc Update", "Done", [B.interlock, B.panel], { skillIds: ["sk-brand"], documentIds: ["d-brand"] }),
  log("Personal site: redesign built (light and dark)", "2026-12-02", "Claude", "Build Milestone", "Done", [B.panel], { documentIds: ["d-site-design"], skillIds: ["sk-brand"] }),
  log("mmalmeida.dev: editorial redesign and custom domain live", "2026-12-08", "Gemini", "Build Milestone", "Done", [B.panel], { documentIds: ["d-brand"] }),
  log("mmalmeida.dev: hardening, CSP, tests and CI", "2026-12-08", "Gemini", "Build Milestone", "Done", [B.panel]),
  log("Plan: public skill set for traction", "2026-12-10", "Claude", "Doc Update", "Pending Review", [B.panel, B.interlock], { documentIds: ["d-skillset"], skillIds: ["sk-bloat"] }),
  log("Finance block: final pass and Cartões toggle", "2026-12-12", "Claude", "Build Milestone", "Done", [B.dial], { documentIds: ["d-finance-spec", "d-guide"], skillIds: ["sk-blocks"] }),
  log("Finance block: tabs for Contas and Subscrições", "2026-12-12", "Claude", "Build Milestone", "Pending Review", [B.dial], { documentIds: ["d-finance-spec"], skillIds: ["sk-blocks"] }),
  log("Dial ship state recorded", "2026-12-13", "Grok Build", "Build Milestone", "Done", [B.dial], { skillIds: ["sk-blocks"] }),
  log("Kit PR 1 merged; layer 1 mirror synced", "2026-12-10", "Claude", "Doc Update", "Done", [B.kit], { documentIds: ["d-kit-blueprint"], skillIds: ["sk-save"] }),
  log("Kit: two-layer architecture and five skills", "2026-12-06", "Gemini", "Build Milestone", "Done", [B.kit], { documentIds: ["d-kit-blueprint"] }),
  log("Moss Kids: Story Maker shipped", "2026-11-28", "Gemini", "Build Milestone", "Done", [B.moss], { system: "Moss Kids" }),
  log("Soul v0.0.16: build naming rule", "2026-12-20", "Claude", "Doc Update", "Done", [B.junction], { documentIds: ["d-soul", "d-naming"], skillIds: ["sk-save"] }),
  // Vault-wide work: no build linked, System is Docs & Vault.
  log("Lessons: Enforced by field added", "2026-12-10", "Claude", "Schema Change", "Done", [], { documentIds: ["d-soul"], skillIds: ["sk-audit"] }),
  log("Memory certification pass", "2026-12-01", "Claude", "Audit", "Done", [], { skillIds: ["sk-save"] }),
  log("Skills: four prose lessons moved into skill steps", "2026-12-10", "Claude", "Doc Update", "Done", [], { skillIds: ["sk-bloat", "sk-save"] }),
  log("Vault governance: certification lifecycle", "2026-11-27", "Gemini", "Schema Change", "Done", [], { skillIds: ["sk-save"], documentIds: ["d-soul"] }),
  log("Documents: Projects relation replaces text field", "2026-12-06", "Claude", "Schema Change", "Pending Review", [], { documentIds: ["d-soul"], skillIds: ["sk-save"] }),
  log("Captured AI coding learnings", "2026-12-01", "ChatGPT", "Doc Update", "Done", []),
]

const roadmap: RoadmapRow[] = [
  { id: "r-brief", title: "Live brief: State of Today page", status: "Backlog", lastEdited: "2026-12-21", buildIds: [B.junction], phase: "Post-Launch", testStatus: "Untested", priority: "P1 · Core", targetDate: null, verification: null },
  { id: "r-intake", title: "Intake: outside sources feed the Vault", status: "Backlog", lastEdited: "2026-12-21", buildIds: [B.junction], phase: "Post-Launch", testStatus: "Untested", priority: "P2 · Nice to have", targetDate: null, verification: null },
  { id: "r-1", title: "Four-rule core with tests", status: "Passed / Done", lastEdited: "2026-12-14", buildIds: [B.interlock], phase: "M0 · Setup", testStatus: "Unit / Fake Passing", priority: "P0 · Blocker", targetDate: "2026-12-14", verification: "PR #4" },
  { id: "r-2", title: "Audit command", status: "Passed / Done", lastEdited: "2026-12-14", buildIds: [B.interlock], phase: "MVP / Phase 1", testStatus: "E2E / Live Passing", priority: "P1 · Core", targetDate: "2026-12-14", verification: "PR #6" },
  { id: "r-3", title: "Notion approval queue backend", status: "Testing / QA", lastEdited: "2026-12-16", buildIds: [B.interlock], phase: "MVP / Phase 1", testStatus: "Unit / Fake Passing", priority: "P1 · Core", targetDate: null, verification: null },
  { id: "r-4", title: "GitHub adapter", status: "Blocked", lastEdited: "2026-12-18", buildIds: [B.interlock], phase: "Phase 2", testStatus: "Failing", priority: "P1 · Core", targetDate: null, verification: null },
  { id: "r-5", title: "Public README and examples", status: "In Progress", lastEdited: "2026-12-19", buildIds: [B.interlock], phase: "Launch & GTM", testStatus: "Untested", priority: "P2 · Nice to have", targetDate: null, verification: null },
  { id: "r-6", title: "Custom domain and CSP", status: "Passed / Done", lastEdited: "2026-12-08", buildIds: [B.panel], phase: "Launch & GTM", testStatus: "E2E / Live Passing", priority: "P0 · Blocker", targetDate: "2026-12-08", verification: "PR #3" },
  { id: "r-7", title: "Wave 1 posts", status: "Passed / Done", lastEdited: "2026-12-08", buildIds: [B.panel], phase: "Launch & GTM", testStatus: "E2E / Live Passing", priority: "P1 · Core", targetDate: "2026-12-08", verification: "Live on site" },
  { id: "r-8", title: "Finance tabs", status: "Testing / QA", lastEdited: "2026-12-13", buildIds: [B.dial], phase: "Phase 2", testStatus: "Unit / Fake Passing", priority: "P1 · Core", targetDate: null, verification: null },
  { id: "r-9", title: "Resumo block", status: "Passed / Done", lastEdited: "2026-12-12", buildIds: [B.dial], phase: "MVP / Phase 1", testStatus: "E2E / Live Passing", priority: "P0 · Blocker", targetDate: "2026-12-12", verification: "Tag 12u" },
]

const memories: MemoryRow[] = [
  { id: "mem-1", title: "No emojis anywhere", source: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-20" },
  { id: "mem-2", title: "Brand system on mmalmeida.dev", source: "Gemini", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-17" },
  { id: "mem-3", title: "Finance block stays on its test page", source: "ChatGPT", certification: "Needs Review", certifiedBy: null, date: "2026-12-18" },
  { id: "mem-4", title: "Vault is the hub for every agent", source: "Notion AI", certification: "Draft", certifiedBy: null, date: "2026-12-04" },
]

const posts: PostRow[] = [
  { id: "po-daft", title: "X — My AI team (Daft Punk)", agent: "Grok Bot", state: "Pronto", date: "2026-12-12" },
  { id: "po-daft-ig", title: "Instagram — Carrossel My AI team", agent: "Grok Bot", state: "Pronto", date: "2026-12-12" },
  { id: "po-teaser", title: "X — I tried to break my own AI agents", agent: "Grok Bot", state: "Publicado", date: "2026-12-14" },
  { id: "po-walk", title: "X — Death Stranding (Low Roar walk)", agent: "Grok Bot", state: "Publicado", date: "2026-12-14" },
  { id: "po-soc", title: "X + LinkedIn — Separation of Concerns", agent: "Grok Bot", state: "Ideia", date: "2026-12-20" },
]

export function sampleSystemData(): SystemData {
  return {
    memories: ready(memories),
    skills: ready(skills),
    lessons: ready(lessons),
    logs: ready(logs),
    documents: ready(documents),
    builds: ready(builds),
    roadmap: ready(roadmap),
    posts: ready(posts),
  }
}

export const SAMPLE_BUILDS = B
