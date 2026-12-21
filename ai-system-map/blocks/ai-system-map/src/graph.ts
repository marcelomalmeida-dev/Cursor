/** Static schematic: columns, nodes, and the wiring between them. */

export type ColumnId = "sources" | "rules" | "memory" | "product" | "deploy"

export type NodeKind =
  | "agent"
  | "person"
  | "page"
  | "database"
  | "static"
  | "deploy"

export type NodeId =
  | "marcelo"
  | "claude"
  | "gemini"
  | "notion-ai"
  | "chatgpt"
  | "grok-bot"
  | "grok-build"
  | "soul"
  | "skills"
  | "lessons"
  | "memories"
  | "logs"
  | "documents"
  | "posts"
  | "brief"
  | "builds"
  | "roadmap"
  | "projects"
  | "tasks"
  | "github"
  | "host-mmalmeida"
  | "host-vercel"
  | "host-notion"
  | "host-releases"
  | "host-other"
  | "claude-skills"
  | "gemini-skills"

export type EdgeKind = "read" | "write" | "relation" | "deploy" | "certify" | "loop" | "export"

export type GraphNode = {
  id: NodeId
  column: ColumnId
  label: string
  kind: NodeKind
  dimmed?: boolean
  purpose: string
  notionUrl?: string
}

export type GraphEdge = {
  id: string
  from: NodeId
  to: NodeId
  kind: EdgeKind
  directed: boolean
  dashed?: boolean
  /** Relation label shown in the detail panel. */
  label?: string
}

export const COLUMNS: Array<{ id: ColumnId; kicker: string }> = [
  { id: "sources", kicker: "01 Sources" },
  { id: "rules", kicker: "02 Rules" },
  { id: "memory", kicker: "03 Memory and record" },
  { id: "product", kicker: "04 Product" },
  { id: "deploy", kicker: "05 Deploy" },
]

export const NODES: GraphNode[] = [
  {
    id: "marcelo",
    column: "sources",
    label: "Marcelo",
    kind: "person",
    purpose: "Certifies memories and lessons. His call wins.",
  },
  {
    id: "claude",
    column: "sources",
    label: "Claude",
    kind: "agent",
    purpose: "Reads the rules and memory, then writes records back.",
  },
  {
    id: "gemini",
    column: "sources",
    label: "Gemini · Antigravity",
    kind: "agent",
    purpose: "Reads the rules and memory, then writes records back.",
  },
  {
    id: "notion-ai",
    column: "sources",
    label: "Notion AI",
    kind: "agent",
    purpose: "Reads the rules and memory, then writes records back.",
  },
  {
    id: "chatgpt",
    column: "sources",
    label: "ChatGPT",
    kind: "agent",
    purpose: "Reads the rules and memory, then writes records back.",
  },
  {
    id: "grok-bot",
    column: "sources",
    label: "Grok Bot",
    kind: "agent",
    purpose: "Reads the rules and memory, then writes records back.",
  },
  {
    id: "grok-build",
    column: "sources",
    label: "Grok Build",
    kind: "agent",
    purpose: "Coding agent. Reads the rules and memory, then writes records back.",
  },
  {
    id: "soul",
    column: "rules",
    label: "Soul",
    kind: "page",
    purpose: "The operating guide every agent reads before working.",
    notionUrl: "https://app.notion.com/p/40669d3ce30a817aae02d34f093cd68a",
  },
  {
    id: "skills",
    column: "rules",
    label: "Skills",
    kind: "database",
    purpose: "The only home for skills. Agents read them before repeatable work.",
    notionUrl: "https://app.notion.com/p/1f62e3e2154a4eea84e74dda8851cfcd",
  },
  {
    id: "lessons",
    column: "rules",
    label: "Lessons",
    kind: "database",
    purpose: "Corrections, so the other agents do not repeat the same mistake.",
    notionUrl: "https://app.notion.com/p/a51029203a4e406ebd170f4893507ad6",
  },
  {
    id: "memories",
    column: "memory",
    label: "Memories",
    kind: "database",
    purpose: "Shared memory. One independently updatable fact per row.",
    notionUrl: "https://app.notion.com/p/564dcd6b631442d9af6214271ca9e47e",
  },
  {
    id: "logs",
    column: "memory",
    label: "Logs",
    kind: "database",
    purpose: "The operational and decision log every agent appends after material work.",
    notionUrl: "https://app.notion.com/p/42069d3ce30a8178996cc5bd51af16a1",
  },
  {
    id: "documents",
    column: "memory",
    label: "Documents",
    kind: "database",
    purpose: "The unified repository for specs, plans, research, and reports.",
    notionUrl: "https://app.notion.com/p/56315a1661f246728881db833f28af98",
  },
  {
    id: "brief",
    column: "rules",
    label: "Today brief",
    kind: "database",
    dimmed: true,
    purpose: "Planned: a daily State of Today page Marcelo reads in seconds, built from Logs, Roadmap and Memories. On the Junction roadmap, not built yet.",
    notionUrl: "https://app.notion.com/p/43d69d3ce30a81378c28f8c827550169",
  },
  {
    id: "posts",
    column: "memory",
    label: "Posts",
    kind: "database",
    purpose: "Social posts for X, Instagram and LinkedIn, with the agent that wrote each one.",
    notionUrl: "https://app.notion.com/p/43469d3ce30a81ebac0ccfae4be8aa08",
  },
  {
    id: "builds",
    column: "product",
    label: "Builds",
    kind: "database",
    purpose: "AI builds and products, from idea through live.",
    notionUrl: "https://app.notion.com/p/41b69d3ce30a817f921cf2beecf55fce",
  },
  {
    id: "roadmap",
    column: "product",
    label: "Roadmap",
    kind: "database",
    purpose: "Features, milestones, QA checks, and launch gates for each build.",
    notionUrl: "https://app.notion.com/p/42069d3ce30a817c828fc9421b731e09",
  },
  {
    id: "projects",
    column: "product",
    label: "Projects",
    kind: "static",
    dimmed: true,
    purpose: "Personal projects outside the AI pipeline. Shown for the relation, not queried.",
    notionUrl: "https://app.notion.com/p/42969d3ce30a81169a1ffbdba2714f47",
  },
  {
    id: "tasks",
    column: "product",
    label: "Tasks",
    kind: "static",
    dimmed: true,
    purpose: "Personal actions outside the AI pipeline. Shown for the relation, not queried.",
    notionUrl: "https://app.notion.com/p/42969d3ce30a81118c8feae633794890",
  },
  {
    id: "github",
    column: "deploy",
    label: "GitHub repos",
    kind: "deploy",
    purpose: "Builds that have a repository URL.",
  },
  {
    id: "host-mmalmeida",
    column: "deploy",
    label: "mmalmeida.dev",
    kind: "deploy",
    purpose: "Builds whose live URL is on mmalmeida.dev.",
  },
  {
    id: "host-vercel",
    column: "deploy",
    label: "vercel.app",
    kind: "deploy",
    purpose: "Builds whose live URL is on vercel.app.",
  },
  {
    id: "host-notion",
    column: "deploy",
    label: "Notion pages",
    kind: "deploy",
    purpose: "Builds whose live URL is a Notion page.",
  },
  {
    id: "host-releases",
    column: "deploy",
    label: "GitHub releases",
    kind: "deploy",
    purpose: "Builds whose live URL is a GitHub release.",
  },
  {
    id: "host-other",
    column: "deploy",
    label: "Other hosts",
    kind: "deploy",
    purpose: "Builds whose live URL is on another host.",
  },
  {
    id: "claude-skills",
    column: "deploy",
    label: "Claude skills",
    kind: "deploy",
    purpose: "Manual skill exports to Claude. Not synced.",
  },
  {
    id: "gemini-skills",
    column: "deploy",
    label: "Gemini skills",
    kind: "deploy",
    purpose: "Manual skill exports to Gemini. Not synced.",
  },
]

const READ_TARGETS: NodeId[] = ["soul", "skills", "lessons", "memories"]
const AGENTS: NodeId[] = ["claude", "gemini", "notion-ai", "chatgpt", "grok-bot", "grok-build"]

function edge(
  from: NodeId,
  to: NodeId,
  kind: EdgeKind,
  extra: Partial<GraphEdge> = {},
): GraphEdge {
  return {
    id: `${kind}:${from}->${to}`,
    from,
    to,
    kind,
    directed: kind !== "relation",
    ...extra,
  }
}

export const EDGES: GraphEdge[] = [
  ...(["marcelo", ...AGENTS] as NodeId[]).flatMap((agent) =>
    READ_TARGETS.map((target) => edge(agent, target, "read")),
  ),
  ...AGENTS.flatMap((agent) =>
    (["memories", "logs", "documents", "lessons", "posts"] as NodeId[]).map((target) =>
      edge(agent, target, "write"),
    ),
  ),
  edge("marcelo", "memories", "certify", { label: "Certified by" }),
  edge("marcelo", "lessons", "certify", { label: "Certified by" }),
  edge("builds", "roadmap", "relation", { label: "Roadmap / Build" }),
  edge("builds", "documents", "relation", { label: "Documents / Build" }),
  edge("builds", "logs", "relation", { label: "Logs / Build" }),
  edge("logs", "documents", "relation", { label: "Document" }),
  edge("logs", "skills", "relation", { label: "Skill" }),
  edge("skills", "lessons", "relation", { label: "Lessons / Skill" }),
  edge("skills", "logs", "relation", { label: "Logs" }),
  edge("documents", "projects", "relation", { directed: true, label: "Projects" }),
  edge("documents", "tasks", "relation", { directed: true, label: "Tasks" }),
  edge("documents", "documents", "relation", { label: "Parent item / Sub-item" }),
  edge("tasks", "roadmap", "relation", { directed: true, label: "Roadmap Item" }),
  edge("projects", "tasks", "relation", { label: "Projects / Tasks" }),
  edge("builds", "github", "deploy", { label: "Repo URL" }),
  edge("builds", "host-mmalmeida", "deploy", { label: "Live URL" }),
  edge("builds", "host-vercel", "deploy", { label: "Live URL" }),
  edge("builds", "host-notion", "deploy", { label: "Live URL" }),
  edge("builds", "host-releases", "deploy", { label: "Live URL" }),
  edge("builds", "host-other", "deploy", { label: "Live URL" }),
  edge("skills", "claude-skills", "export", { dashed: true, label: "Manual export" }),
  edge("skills", "gemini-skills", "export", { dashed: true, label: "Manual export" }),
  edge("lessons", "skills", "loop", { dashed: true, label: "Needs Review" }),
]

export const NODE_BY_ID = Object.fromEntries(NODES.map((node) => [node.id, node])) as Record<
  NodeId,
  GraphNode
>

export function edgesForView(view: "flow" | "relations"): GraphEdge[] {
  if (view === "relations") {
    return EDGES.filter((item) => item.kind === "relation" || item.kind === "loop")
  }
  return EDGES.filter((item) => item.kind !== "relation")
}

export function nodesForView(view: "flow" | "relations"): GraphNode[] {
  if (view === "relations") {
    return NODES.filter(
      (node) => node.kind === "database" || node.kind === "static",
    )
  }
  return NODES
}
