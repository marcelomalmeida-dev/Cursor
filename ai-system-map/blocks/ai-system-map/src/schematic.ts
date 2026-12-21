/**
 * The Vault as an ERD drawn like an electrical schematic.
 *
 * Every database is a component (U1, U2, ...). Its properties are pins: the title is the
 * key pin, relations are terminals wired to the matching pin on the other database, with
 * ERD cardinality marks at each end. The Agent or Source pin taps the write bus that every
 * agent (V1..V4) drives. Marcelo (V0) drives the certify rail. The rules agents read
 * before work loop back over the top of the board on a dashed read rail. Builds drive the
 * output connectors (J1, J2, ...) on the right.
 *
 * Two parts, both pure: buildSchematic turns rows into components and nets, and
 * layoutSchematic places them on a fixed grid and routes every wire orthogonally, with a
 * hop wherever two different nets cross.
 */
import type { NodeId } from "./graph"
import {
  AGENTS,
  certificationSplit,
  deploySummary,
  inWindow,
  type ActivityWindow,
  type HostGroupId,
  type SystemRows,
} from "./metrics.ts"

export type PinKind = "key" | "relation" | "agent" | "certify" | "state" | "out" | "read"

export type Pin = {
  id: string
  label: string
  kind: PinKind
  /** Right-hand text: what the pin connects to, a count, or a state split. */
  note: string
  /** Which edge the terminal sits on. State pins have none. */
  side: "l" | "r" | "none"
  fault?: boolean
}

export type Led = "off" | "active" | "pass" | "fault"

export type Component = {
  id: NodeId
  ref: string
  name: string
  column: 1 | 2 | 3
  rows: number | null
  touched: number | null
  led: Led
  pins: Pin[]
  /** Shown under the name. */
  role: string
  /** On the roadmap but not built: drawn dashed, never counted as live. */
  planned?: boolean
}

/** An outside source that should feed the Vault (Junction roadmap: Intake). */
export type Input = {
  id: string
  name: string
  state: "planned" | "live" | "not connected"
}

export type Source = {
  id: NodeId
  ref: string
  name: string
  writes: number
  split: string
  /** Components this source has ever written to (or certified, for Marcelo). */
  dests: NodeId[]
}

export type Output = {
  id: NodeId
  ref: string
  name: string
  count: number
}

/** ERD cardinality at one end of a relation: one bar, or a crow's foot for many. */
export type Card = "1" | "n"

export type WireKind = "relation" | "write" | "read" | "certify" | "out"

export type SchematicWire = {
  from: string
  to: string
  kind: WireKind
  arrow: boolean
  /** Route under the board instead of straight across: for wires that would cross a column. */
  street?: boolean
  /** Cardinality at the from and to ends. Relations only. */
  card?: [Card, Card]
  /** Components this wire belongs to, for focus. */
  ends: NodeId[]
}

export type Schematic = {
  sources: Source[]
  components: Component[]
  outputs: Output[]
  wires: SchematicWire[]
  /** Outside sources, from the Junction roadmap. Empty until that item exists. */
  inputs: Input[]
  /** Whether the intake roadmap item is done. */
  inputsLive: boolean
}

/** A Junction roadmap item by the start of its title: does it exist, and is it done? */
export function roadmapItem(rows: SystemRows, prefix: string): { exists: boolean; done: boolean } {
  const row = rows.roadmap.find((r) => r.title.toLowerCase().startsWith(prefix.toLowerCase()))
  return { exists: Boolean(row), done: row?.status === "Passed / Done" }
}

const INPUTS: Array<{ id: string; name: string; connected: boolean }> = [
  { id: "github", name: "GitHub", connected: true },
  { id: "gmail", name: "Gmail", connected: true },
  { id: "calendar", name: "Calendar, meetings", connected: true },
  { id: "drive", name: "Google Drive", connected: true },
  { id: "slack", name: "Slack", connected: false },
]

export const pinKey = (component: NodeId, pin: string) => `pin:${component}:${pin}`

const has = (ids: string[] | undefined) => (ids?.length ?? 0) > 0

function split(rows: Array<{ certification: string | null }>): { text: string; fault: boolean } {
  const s = certificationSplit(rows)
  const parts = [`${s.certified} certified`, `${s.draft} draft`]
  if (s.needsReview) parts.push(`${s.needsReview} review`)
  return { text: parts.join(" · "), fault: s.needsReview > 0 }
}

function countBy<T>(rows: T[], pick: (row: T) => string | null | undefined, order: string[], rename: Record<string, string> = {}): string {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = pick(row)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return order
    .filter((key) => counts.get(key))
    .map((key) => `${counts.get(key)} ${rename[key] ?? key.toLowerCase()}`)
    .join(" · ")
}

const SOURCE_ID: Record<string, NodeId> = {
  Claude: "claude",
  Gemini: "gemini",
  "Notion AI": "notion-ai",
  ChatGPT: "chatgpt",
  "Grok Bot": "grok-bot",
  "Grok Build": "grok-build",
}

export function buildSchematic(rows: SystemRows, window: ActivityWindow, today: string): Schematic {
  const touched = (dates: Array<string | null>) => dates.filter((d) => inWindow(d, window, today)).length
  const recent = <T extends { date: string | null }>(list: T[]) => list.filter((r) => inWindow(r.date, window, today))

  const posts = rows.posts ?? []
  const brief = roadmapItem(rows, "Live brief")
  const intake = roadmapItem(rows, "Intake")

  // Sources: Marcelo certifies, the agents write.
  const sources: Source[] = []
  AGENTS.forEach((agent, index) => {
    const id = SOURCE_ID[agent]
    const logs = recent(rows.logs).filter((r) => r.agent === agent).length
    const docs = recent(rows.documents).filter((r) => r.agent === agent).length
    const mems = recent(rows.memories).filter((r) => r.source === agent).length
    const less = recent(rows.lessons).filter((r) => r.agent === agent).length
    const post = recent(posts).filter((r) => r.agent === agent).length
    const parts = [logs && `${logs} log`, docs && `${docs} doc`, mems && `${mems} mem`, less && `${less} lesson`, post && `${post} post`].filter(Boolean)
    const dests: NodeId[] = []
    if (rows.memories.some((r) => r.source === agent)) dests.push("memories")
    if (rows.documents.some((r) => r.agent === agent)) dests.push("documents")
    if (rows.logs.some((r) => r.agent === agent)) dests.push("logs")
    if (rows.lessons.some((r) => r.agent === agent)) dests.push("lessons")
    if (posts.some((r) => r.agent === agent)) dests.push("posts")
    sources.push({
      id,
      ref: `V${index + 1}`,
      name: agent === "Gemini" ? "Gemini · Antigravity" : agent,
      writes: logs + docs + mems + less + post,
      split: parts.length ? parts.join(" · ") : "idle",
      dests,
    })
  })
  const certified =
    recent(rows.memories).filter((r) => r.certifiedBy === "Marcelo").length +
    recent(rows.lessons).filter((r) => r.certifiedBy === "Marcelo").length
  sources.unshift({
    id: "marcelo",
    ref: "V0",
    name: "Marcelo",
    writes: certified,
    split: `${certified} certified`,
    dests: ["memories", "lessons"],
  })

  const mem = split(rows.memories)
  const skl = split(rows.skills)
  const les = split(rows.lessons)
  const blockedLogs = rows.logs.filter((r) => r.status === "Blocked").length
  const blockedRoad = rows.roadmap.filter((r) => r.status === "Blocked").length
  const deploy = deploySummary(rows.builds)
  const liveBuilds = rows.builds.filter((r) => r.stage === "Live / Shipped").length
  const liveUrls = Object.values(deploy.hosts).reduce((a, b) => a + b, 0)
  const linked = (n: number) => `${n} linked`
  const skillIdsUsed = new Set(rows.logs.flatMap((l) => l.skillIds ?? []))

  const components: Component[] = [
    // Column 1: everything the agents write.
    {
      id: "memories",
      ref: "U1",
      name: "Memories",
      role: "One fact per row",
      column: 1,
      rows: rows.memories.length,
      touched: touched(rows.memories.map((r) => r.date)),
      led: mem.fault ? "fault" : "active",
      pins: [
        { id: "source", label: "Source", kind: "agent", note: "write bus", side: "l" },
        { id: "certifiedBy", label: "Certified by", kind: "certify", note: "Marcelo, agent", side: "l" },
        { id: "certification", label: "Certification", kind: "state", note: mem.text, side: "none", fault: mem.fault },
        { id: "read", label: "Read before work", kind: "read", note: "read rail", side: "r" },
      ],
    },
    {
      id: "documents",
      ref: "U2",
      name: "Documents",
      role: "Specs, research, plans",
      column: 1,
      rows: rows.documents.length,
      touched: touched(rows.documents.map((r) => r.date)),
      led: "active",
      pins: [
        { id: "title", label: "Title", kind: "key", note: "from Logs", side: "r" },
        { id: "agent", label: "Agent", kind: "agent", note: "write bus", side: "l" },
        { id: "build", label: "Build", kind: "relation", note: linked(rows.documents.filter((r) => has(r.buildIds)).length), side: "r" },
      ],
    },
    {
      id: "logs",
      ref: "U3",
      name: "Logs",
      role: "What each agent did",
      column: 1,
      rows: rows.logs.length,
      touched: touched(rows.logs.map((r) => r.date)),
      led: blockedLogs ? "fault" : "active",
      pins: [
        { id: "document", label: "Document", kind: "relation", note: linked(rows.logs.filter((r) => has(r.documentIds)).length), side: "r" },
        { id: "agent", label: "Agent", kind: "agent", note: "write bus", side: "l" },
        { id: "skill", label: "Skill", kind: "relation", note: linked(rows.logs.filter((r) => has(r.skillIds)).length), side: "r" },
        { id: "build", label: "Build", kind: "relation", note: linked(rows.logs.filter((r) => has(r.buildIds)).length), side: "r" },
        {
          id: "status",
          label: "Status",
          kind: "state",
          note: countBy(rows.logs, (r) => r.status, ["Done", "Pending Review", "Blocked"], { "Pending Review": "review" }) || "none",
          side: "none",
          fault: blockedLogs > 0,
        },
      ],
    },
    {
      id: "lessons",
      ref: "U4",
      name: "Lessons",
      role: "Corrections for all agents",
      column: 1,
      rows: rows.lessons.length,
      touched: touched(rows.lessons.map((r) => r.date)),
      led: les.fault ? "fault" : "pass",
      pins: [
        { id: "agent", label: "Agent", kind: "agent", note: "write bus", side: "l" },
        { id: "certifiedBy", label: "Certified by", kind: "certify", note: "Marcelo", side: "l" },
        { id: "skill", label: "Skill", kind: "relation", note: linked(rows.lessons.filter((r) => has(r.skillIds)).length), side: "r" },
        { id: "certification", label: "Certification", kind: "state", note: les.text, side: "none", fault: les.fault },
      ],
    },
    ...(rows.posts
      ? [
          {
            id: "posts" as NodeId,
            ref: "U9",
            name: "Posts",
            role: "Social posts, X and LinkedIn",
            column: 1 as const,
            rows: posts.length,
            touched: touched(posts.map((r) => r.date)),
            led: "active" as const,
            pins: [
              { id: "agent", label: "Agent", kind: "agent" as const, note: "write bus", side: "l" as const },
              {
                id: "state",
                label: "Estado",
                kind: "state" as const,
                note: countBy(posts, (r) => r.state, ["Publicado", "Pronto", "Rascunho", "Ideia"], {
                  Publicado: "published",
                  Pronto: "ready",
                  Rascunho: "draft",
                  Ideia: "idea",
                }) || "none",
                side: "none" as const,
              },
            ],
          },
        ]
      : []),
    // Column 2: the rules every agent reads.
    ...(brief.exists
      ? [
          {
            id: "brief" as NodeId,
            ref: "U10",
            name: "Today brief",
            role: "State of Today, for Marcelo",
            column: 2 as const,
            rows: null,
            touched: null,
            led: (brief.done ? "pass" : "off") as Led,
            planned: !brief.done,
            pins: [
              { id: "from", label: "Built from", kind: "state" as const, note: "Logs · Roadmap · Memories", side: "none" as const },
              { id: "reader", label: "Read by", kind: "state" as const, note: "Marcelo · desktop and phone", side: "none" as const },
              {
                id: "status",
                label: "Status",
                kind: "state" as const,
                note: brief.done ? "live, daily" : "planned · Junction roadmap",
                side: "none" as const,
              },
            ],
          },
        ]
      : []),
    {
      id: "soul",
      ref: "U5",
      name: "Soul",
      role: "Operating guide",
      column: 2,
      rows: null,
      touched: null,
      led: "pass",
      pins: [{ id: "read", label: "Read before work", kind: "read", note: "read rail", side: "r" }],
    },
    {
      id: "skills",
      ref: "U6",
      name: "Skills",
      role: "Repeatable procedures",
      column: 2,
      rows: rows.skills.length,
      touched: touched(rows.skills.map((r) => r.lastUpdated)),
      led: skl.fault ? "fault" : "active",
      pins: [
        { id: "logs", label: "Logs", kind: "relation", note: `${rows.skills.filter((r) => skillIdsUsed.has(r.id)).length} used`, side: "l" },
        { id: "lessons", label: "Lessons", kind: "relation", note: linked(rows.skills.filter((r) => has(r.lessonIds)).length), side: "l" },
        { id: "certification", label: "Certification", kind: "state", note: skl.text, side: "none", fault: skl.fault },
        { id: "read", label: "Read before work", kind: "read", note: "read rail", side: "r" },
      ],
    },
    // Column 3: product.
    {
      id: "builds",
      ref: "U7",
      name: "Builds",
      role: "Products, idea to live",
      column: 3,
      rows: rows.builds.length,
      touched: null,
      led: "active",
      pins: [
        { id: "documents", label: "Documents", kind: "relation", note: "two-way", side: "l" },
        { id: "logs", label: "Logs", kind: "relation", note: "two-way", side: "l" },
        { id: "stage", label: "Stage", kind: "state", note: `${liveBuilds} live of ${rows.builds.length}`, side: "none" },
        { id: "roadmap", label: "Roadmap", kind: "relation", note: "two-way", side: "r" },
        { id: "repo", label: "Repo URL", kind: "out", note: `${deploy.repos} repos`, side: "r" },
        { id: "live", label: "Live URL", kind: "out", note: `${liveUrls} live`, side: "r" },
      ],
    },
    {
      id: "roadmap",
      ref: "U8",
      name: "Roadmap",
      role: "Features and launch gates",
      column: 3,
      rows: rows.roadmap.length,
      touched: null,
      led: blockedRoad ? "fault" : "active",
      pins: [
        { id: "build", label: "Build", kind: "relation", note: linked(rows.roadmap.filter((r) => has(r.buildIds)).length), side: "r" },
        {
          id: "status",
          label: "Status",
          kind: "state",
          note:
            countBy(rows.roadmap, (r) => r.status, ["Passed / Done", "In Progress", "Testing / QA", "Blocked", "Backlog"], {
              "Passed / Done": "done",
              "In Progress": "active",
              "Testing / QA": "QA",
            }) || "none",
          side: "none",
          fault: blockedRoad > 0,
        },
      ],
    },
  ]

  const hostOut: Array<{ id: NodeId; group: HostGroupId; name: string }> = [
    { id: "host-mmalmeida", group: "mmalmeida.dev", name: "mmalmeida.dev" },
    { id: "host-vercel", group: "vercel.app", name: "vercel.app" },
    { id: "host-notion", group: "notion", name: "Notion pages" },
    { id: "host-releases", group: "github-releases", name: "GitHub releases" },
    { id: "host-other", group: "other", name: "Other hosts" },
  ]
  const outputs: Output[] = [{ id: "github", ref: "J1", name: "GitHub repos", count: deploy.repos }]
  for (const host of hostOut) {
    if (deploy.hosts[host.group] > 0) {
      outputs.push({ id: host.id, ref: `J${outputs.length + 1}`, name: host.name, count: deploy.hosts[host.group] })
    }
  }

  const P = pinKey
  const agents = sources.filter((s) => s.id !== "marcelo")
  const writers = (dest: NodeId) => agents.filter((s) => s.dests.includes(dest)).map((s) => s.id)
  const readers = agents.map((s) => s.id)
  const wires: SchematicWire[] = [
    // The write bus taps every Agent or Source pin.
    ...(["memories", "documents", "logs", "lessons", ...(rows.posts ? ["posts"] : [])] as NodeId[]).map((dest) => ({
      from: "bus:write",
      to: P(dest, dest === "memories" ? "source" : "agent"),
      kind: "write" as const,
      arrow: true,
      ends: [dest, ...writers(dest)],
    })),
    // Marcelo certifies.
    { from: "src:marcelo", to: P("memories", "certifiedBy"), kind: "certify", arrow: true, ends: ["marcelo", "memories"] },
    { from: "src:marcelo", to: P("lessons", "certifiedBy"), kind: "certify", arrow: true, ends: ["marcelo", "lessons"] },
    // Relations, pin to pin, with cardinality.
    { from: P("logs", "document"), to: P("documents", "title"), kind: "relation", arrow: false, card: ["n", "1"], ends: ["logs", "documents"] },
    { from: P("logs", "skill"), to: P("skills", "logs"), kind: "relation", arrow: false, card: ["n", "n"], ends: ["logs", "skills"] },
    { from: P("lessons", "skill"), to: P("skills", "lessons"), kind: "relation", arrow: false, card: ["n", "n"], ends: ["lessons", "skills"] },
    { from: P("documents", "build"), to: P("builds", "documents"), kind: "relation", arrow: false, street: true, card: ["n", "1"], ends: ["documents", "builds"] },
    { from: P("logs", "build"), to: P("builds", "logs"), kind: "relation", arrow: false, street: true, card: ["n", "1"], ends: ["logs", "builds"] },
    { from: P("builds", "roadmap"), to: P("roadmap", "build"), kind: "relation", arrow: false, card: ["1", "n"], ends: ["builds", "roadmap"] },
    // Rules loop back to every agent on the read rail.
    { from: P("memories", "read"), to: "bus:read", kind: "read", arrow: false, ends: ["memories", ...readers] },
    { from: P("soul", "read"), to: "bus:read", kind: "read", arrow: false, ends: ["soul", ...readers] },
    { from: P("skills", "read"), to: "bus:read", kind: "read", arrow: false, ends: ["skills", ...readers] },
    // Deploy outputs.
    ...outputs.map((out) => ({
      from: P("builds", out.id === "github" ? "repo" : "live"),
      to: `out:${out.id}`,
      kind: "out" as const,
      arrow: true,
      ends: ["builds", out.id] as NodeId[],
    })),
  ]

  const inputs: Input[] = intake.exists
    ? INPUTS.map((i) => ({ id: i.id, name: i.name, state: !i.connected ? "not connected" : intake.done ? "live" : "planned" }))
    : []

  return { sources, components, outputs, wires, inputs, inputsLive: intake.done }
}

/* ------------------------------------------------------------------ layout */

export const GEO = {
  srcX: 16,
  srcW: 164,
  srcH: 44,
  srcGap: 12,
  readX: 198,
  certX: 214,
  busX: 232,
  col1X: 268,
  colW: 240,
  outW: 176,
  outH: 36,
  outGap: 10,
  stub: 10,
  head: 58,
  pinH: 24,
  stateH: 40,
  compGap: 32,
  lane: 10,
  top: 100,
  /** Lanes reserved in the gap after each column. */
  gapLanes: { 1: 6, 2: 4, 3: 3 } as Record<1 | 2 | 3, number>,
  hop: 4,
  inputHead: 50,
  inputRow: 22,
}

export type Point = [number, number]

export type PlacedPin = Pin & {
  y: number
  tx: number | null
  /** The note on its own lines under the label, when it doesn't fit beside it. */
  lines: string[] | null
}

export type PlacedComponent = Component & {
  x: number
  y: number
  w: number
  h: number
  pinsAt: PlacedPin[]
}

export type PlacedSource = Source & { x: number; y: number; w: number; h: number; outY: number; inY: number | null }

export type PlacedOutput = Output & { x: number; y: number; w: number; h: number; inY: number }

export type RoutedWire = {
  id: string
  kind: WireKind
  /** Wires on one net join with dots and never hop each other. */
  net: string
  points: Point[]
  d: string
  arrow: boolean
  dashed: boolean
  card?: [Card, Card]
  ends: NodeId[]
}

export type Dot = { x: number; y: number; net: string; ends: NodeId[] }

export type PlacedInputs = { x: number; y: number; w: number; h: number; live: boolean; items: Array<Input & { y: number }> }

export type SchematicLayout = {
  width: number
  height: number
  sources: PlacedSource[]
  components: PlacedComponent[]
  outputs: PlacedOutput[]
  wires: RoutedWire[]
  dots: Dot[]
  junction: { x: number; y: number }
  rails: { readX: number; certX: number; busX: number; topY: number }
  inputs: PlacedInputs | null
}

const gapWidth = (lanes: number) => 2 * GEO.stub + 20 + (lanes - 1) * GEO.lane

export function columnX(column: 1 | 2 | 3): number {
  let x = GEO.col1X
  for (let c = 1; c < column; c += 1) x += GEO.colW + gapWidth(GEO.gapLanes[c as 1 | 2 | 3])
  return x
}

function laneX(column: 1 | 2 | 3, index: number): number {
  return columnX(column) + GEO.colW + GEO.stub + 10 + index * GEO.lane
}

/** Average advance of 13px IBM Plex Sans, a little generous so text never meets the edge. */
const CHAR = 6.8
const INNER = () => GEO.colW - 28
const textWidth = (text: string) => text.length * CHAR

/** Greedy wrap on the " · " separators, then on spaces for a segment that is still too long. */
export function wrapNote(note: string, width: number): string[] {
  const lines: string[] = []
  let line = ""
  const push = (part: string, sep: string) => {
    const next = line ? `${line}${sep}${part}` : part
    if (textWidth(next) <= width || !line) line = next
    else {
      lines.push(line)
      line = part
    }
  }
  for (const segment of note.split(" · ")) {
    if (textWidth(segment) <= width) push(segment, " · ")
    else for (const word of segment.split(" ")) push(word, line ? " " : "")
  }
  if (line) lines.push(line)
  return lines
}

function pinLines(pin: Pin): string[] | null {
  if (pin.kind !== "state" && textWidth(`${pin.label}    ${pin.note}`) <= INNER()) return null
  return wrapNote(pin.note, INNER())
}

function pinHeight(pin: Pin): number {
  const lines = pinLines(pin)
  return lines ? GEO.pinH + lines.length * 18 : GEO.pinH
}

export function componentHeight(component: Component): number {
  return GEO.head + component.pins.reduce((sum, pin) => sum + pinHeight(pin), 0) + 10
}

function place(component: Component, x: number, y: number): PlacedComponent {
  let at = y + GEO.head
  const pinsAt: PlacedPin[] = component.pins.map((pin) => {
    const placed: PlacedPin = {
      ...pin,
      y: at + 12,
      tx: pin.side === "l" ? x - GEO.stub : pin.side === "r" ? x + GEO.colW + GEO.stub : null,
      lines: pinLines(pin),
    }
    at += pinHeight(pin)
    return placed
  })
  return { ...component, x, y, w: GEO.colW, h: componentHeight(component), pinsAt }
}

export function layoutSchematic(schematic: Schematic): SchematicLayout {
  const byId = new Map(schematic.components.map((c) => [c.id, c]))
  const placed = new Map<NodeId, PlacedComponent>()
  const top = GEO.top

  // Column 1 stacks in order.
  let y = top
  for (const c of schematic.components.filter((c) => c.column === 1)) {
    placed.set(c.id, place(c, columnX(1), y))
    y += componentHeight(c) + GEO.compGap
  }
  const pinY = (id: NodeId, pin: string) => placed.get(id)?.pinsAt.find((p) => p.id === pin)?.y ?? top

  // Column 2: Soul on top, Skills centred between the two relations that land on it.
  const soul = byId.get("soul")
  const skills = byId.get("skills")
  let col2Bottom = top
  if (soul) {
    placed.set("soul", place(soul, columnX(2), top))
    col2Bottom = top + componentHeight(soul) + GEO.compGap
  }
  const brief = byId.get("brief")
  if (brief) {
    placed.set("brief", place(brief, columnX(2), col2Bottom))
    col2Bottom += componentHeight(brief) + GEO.compGap
  }
  if (skills) {
    const target = (pinY("logs", "skill") + pinY("lessons", "skill")) / 2
    const offset = GEO.head + GEO.pinH
    placed.set("skills", place(skills, columnX(2), Math.max(col2Bottom, Math.round(target - offset))))
  }

  // Column 3: Builds on top, Roadmap under it. The street wires climb the gap before it.
  let y3 = top
  for (const id of ["builds", "roadmap"] as NodeId[]) {
    const c = byId.get(id)
    if (!c) continue
    placed.set(id, place(c, columnX(3), y3))
    y3 += componentHeight(c) + GEO.compGap
  }

  // Sources down the left edge.
  const sources: PlacedSource[] = schematic.sources.map((s, i) => {
    const sy = top + i * (GEO.srcH + GEO.srcGap) + (s.id === "marcelo" ? 0 : GEO.srcGap)
    return {
      ...s,
      x: GEO.srcX,
      y: sy,
      w: GEO.srcW,
      h: GEO.srcH,
      outY: s.id === "marcelo" ? sy + GEO.srcH / 2 : sy + 15,
      inY: s.id === "marcelo" ? null : sy + 31,
    }
  })

  // Outputs stack from the repo pin.
  const outX = columnX(3) + GEO.colW + gapWidth(GEO.gapLanes[3])
  const outTop = pinY("builds", "repo") - GEO.outH / 2
  const outputs: PlacedOutput[] = schematic.outputs.map((o, i) => {
    const oy = outTop + i * (GEO.outH + GEO.outGap)
    return { ...o, x: outX, y: oy, w: GEO.outW, h: GEO.outH, inY: oy + GEO.outH / 2 }
  })

  // Outside inputs under the agents: they reach the Vault through an agent.
  let inputs: PlacedInputs | null = null
  if (schematic.inputs.length) {
    const last = sources[sources.length - 1]
    const iy = (last ? last.y + last.h : top) + GEO.compGap + 12
    inputs = {
      x: GEO.srcX,
      y: iy,
      w: GEO.srcW,
      h: GEO.inputHead + schematic.inputs.length * GEO.inputRow + 8,
      live: schematic.inputsLive,
      items: schematic.inputs.map((input, i) => ({ ...input, y: iy + GEO.inputHead + i * GEO.inputRow + 12 })),
    }
  }

  const components = schematic.components.map((c) => placed.get(c.id)!).filter(Boolean)
  const boardBottom = Math.max(
    ...components.map((c) => c.y + c.h),
    ...(inputs ? [inputs.y + inputs.h] : []),
    ...sources.map((s) => s.y + s.h),
    ...outputs.map((o) => o.y + o.h),
  )
  const topY = top - 34
  const width = outX + GEO.outW + 16

  // Lanes per gap, shared by wires on the same net.
  const lanes: Record<number, Map<string, number>> = { 1: new Map(), 2: new Map(), 3: new Map() }
  const lane = (column: 1 | 2 | 3, net: string) => {
    const map = lanes[column]
    if (!map.has(net)) map.set(net, map.size)
    return laneX(column, map.get(net)!)
  }
  let streets = 0

  const pinAt = (key: string) => {
    const [, comp, pin] = key.split(":") as [string, NodeId, string]
    const c = placed.get(comp)!
    const p = c.pinsAt.find((q) => q.id === pin)!
    return { c, p, x: p.tx ?? c.x + c.w, y: p.y }
  }

  const agents = sources.filter((s) => s.id !== "marcelo")
  const marcelo = sources.find((s) => s.id === "marcelo")
  const allAgentIds = agents.map((s) => s.id)
  const routed: Array<Omit<RoutedWire, "d">> = []
  const dots: Dot[] = []

  // Pre-assign gap-1 lanes so the bracket hugs the column and the street wires sit outermost.
  for (const net of [
    "pin:logs:document",
    "pin:lessons:skill",
    "pin:logs:skill",
    "pin:logs:build",
    "pin:documents:build",
    "read",
  ]) {
    lane(1, net)
  }
  for (const net of ["read", "pin:logs:build", "pin:documents:build"]) lane(2, net)

  // Empty bands in column 2 (between its modules), for wires that cross to Product.
  const col2 = [...placed.values()].filter((c) => c.column === 2).sort((p, q) => p.y - q.y)
  const bands: Array<[number, number]> = []
  for (let i = 0; i + 1 < col2.length; i += 1) {
    const from = col2[i].y + col2[i].h + 10
    const to = col2[i + 1].y - 10
    if (to - from >= GEO.lane * 3) bands.push([from, to])
  }
  const usedY: number[] = []
  const corridorY = (want: number): number | null => {
    for (const [from, to] of bands) {
      let y = Math.min(Math.max(want, from), to)
      // Keep one lane between corridor wires.
      while (usedY.some((u) => Math.abs(u - y) < GEO.lane) && y + GEO.lane <= to) y += GEO.lane
      if (usedY.some((u) => Math.abs(u - y) < GEO.lane)) continue
      if (Math.abs(y - want) > 260) continue
      usedY.push(y)
      return y
    }
    return null
  }

  const writeTaps: number[] = []
  const certTaps: number[] = []
  const readCols: Array<{ x: number; y: number }> = []

  for (const wire of schematic.wires) {
    const id = `${wire.from}>${wire.to}`
    const base = { id, kind: wire.kind, arrow: wire.arrow, dashed: wire.kind === "read", card: wire.card, ends: wire.ends }
    if (wire.kind === "write") {
      const b = pinAt(wire.to)
      writeTaps.push(b.y)
      routed.push({ ...base, net: "write", points: [[GEO.busX, b.y], [b.x, b.y]] })
      continue
    }
    if (wire.kind === "certify") {
      const b = pinAt(wire.to)
      certTaps.push(b.y)
      routed.push({ ...base, net: "certify", points: [[GEO.certX, b.y], [b.x, b.y]] })
      continue
    }
    if (wire.kind === "read") {
      const a = pinAt(wire.from)
      const x = lane(a.c.column, "read")
      readCols.push({ x, y: a.y })
      routed.push({ ...base, net: "read", points: [[a.x, a.y], [x, a.y], [x, topY]] })
      continue
    }
    if (wire.kind === "out") {
      const a = pinAt(wire.from)
      const out = outputs.find((o) => `out:${o.id}` === wire.to)
      if (!out) continue
      const x = lane(3, wire.from)
      routed.push({ ...base, net: wire.from, points: [[a.x, a.y], [x, a.y], [x, out.inY], [out.x - 7, out.inY]] })
      continue
    }
    // Relations.
    const a = pinAt(wire.from)
    const b = pinAt(wire.to)
    if (wire.street) {
      const x1 = lane(a.c.column, wire.from)
      const x2 = lane((b.c.column - 1) as 1 | 2 | 3, wire.from)
      // Prefer a short cut through an empty band of column 2; go under the board only if none fits.
      const cy = corridorY(a.y)
      if (cy !== null) {
        routed.push({ ...base, net: wire.from, points: [[a.x, a.y], [x1, a.y], [x1, cy], [x2, cy], [x2, b.y], [b.x, b.y]] })
        continue
      }
      const sy = boardBottom + 24 + streets * GEO.lane
      streets += 1
      routed.push({ ...base, net: wire.from, points: [[a.x, a.y], [x1, a.y], [x1, sy], [x2, sy], [x2, b.y], [b.x, b.y]] })
    } else if (a.p.side === "r" && b.p.side === "l") {
      const x = lane(a.c.column, wire.from)
      routed.push({ ...base, net: wire.from, points: [[a.x, a.y], [x, a.y], [x, b.y], [b.x, b.y]] })
    } else {
      // Same edge: a bracket in the gap to the right.
      const x = lane(a.c.column, wire.from)
      routed.push({ ...base, net: wire.from, points: [[a.x, a.y], [x, a.y], [x, b.y], [b.x, b.y]] })
    }
  }

  // Write bus: agents drive it, column 1 taps it.
  const agentOut = agents.map((s) => s.outY)
  const busTop = Math.min(...agentOut, ...writeTaps)
  const busBottom = Math.max(...agentOut, ...writeTaps)
  const allWriters: NodeId[] = ["memories", "documents", "logs", "lessons", "posts", ...allAgentIds]
  routed.push({ id: "rail:write", kind: "write", net: "write", points: [[GEO.busX, busTop], [GEO.busX, busBottom]], arrow: false, dashed: false, ends: allWriters })
  for (const s of agents) {
    routed.push({ id: `src:${s.id}>bus`, kind: "write", net: "write", points: [[s.x + s.w, s.outY], [GEO.busX, s.outY]], arrow: false, dashed: false, ends: [s.id, ...s.dests] })
  }
  for (const yy of [...agentOut, ...writeTaps]) {
    if (yy > busTop && yy < busBottom) dots.push({ x: GEO.busX, y: yy, net: "write", ends: allWriters })
  }

  // Certify rail: Marcelo down to his two pins.
  if (marcelo && certTaps.length) {
    const bottom = Math.max(...certTaps)
    routed.push({ id: "rail:certify", kind: "certify", net: "certify", points: [[marcelo.x + marcelo.w, marcelo.outY], [GEO.certX, marcelo.outY], [GEO.certX, bottom]], arrow: false, dashed: false, ends: ["marcelo", "memories", "lessons"] })
    for (const yy of certTaps) if (yy < bottom) dots.push({ x: GEO.certX, y: yy, net: "certify", ends: ["marcelo", "memories", "lessons"] })
  }

  // Read rail: the rules loop over the top of the board and down into every agent.
  if (readCols.length) {
    const readEnds: NodeId[] = ["memories", "soul", "skills", ...allAgentIds]
    const right = Math.max(...readCols.map((r) => r.x))
    const lastIn = Math.max(...agents.map((s) => s.inY ?? 0))
    routed.push({ id: "rail:read", kind: "read", net: "read", points: [[right, topY], [GEO.readX, topY], [GEO.readX, lastIn]], arrow: false, dashed: true, ends: readEnds })
    for (const r of readCols) if (r.x < right) dots.push({ x: r.x, y: topY, net: "read", ends: readEnds })
    // Two pins on one lane (Soul and Skills share a gap): dot where the lower joins.
    const byX = new Map<number, number[]>()
    for (const r of readCols) byX.set(r.x, [...(byX.get(r.x) ?? []), r.y])
    for (const [x, ys] of byX) {
      if (ys.length < 2) continue
      for (const yy of ys.sort((p, q) => p - q).slice(0, -1)) dots.push({ x, y: yy, net: "read", ends: readEnds })
    }
    for (const s of agents) {
      if (s.inY == null) continue
      routed.push({ id: `rail:read>${s.id}`, kind: "read", net: "read", points: [[GEO.readX, s.inY], [s.x + s.w + 7, s.inY]], arrow: true, dashed: true, ends: [s.id, "memories", "soul", "skills"] })
      if (s.inY < lastIn) dots.push({ x: GEO.readX, y: s.inY, net: "read", ends: readEnds })
    }
  }

  // Shared lanes on the out nets fan out with dots.
  const outByNet = new Map<string, Point[][]>()
  for (const w of routed) if (w.kind === "out") outByNet.set(w.net, [...(outByNet.get(w.net) ?? []), w.points])
  for (const [net, list] of outByNet) {
    if (list.length < 2) continue
    const ys = list.map((pts) => pts[2][1]).sort((p, q) => p - q)
    const x = list[0][1][0]
    const startY = list[0][0][1]
    const lo = Math.min(startY, ys[0])
    const hi = Math.max(startY, ys[ys.length - 1])
    for (const yy of [...ys, startY]) if (yy > lo && yy < hi) dots.push({ x, y: yy, net, ends: ["builds"] })
  }

  const wires: RoutedWire[] = routed.map((w) => ({ ...w, d: plainPath(w.points) }))
  const streetBottom = boardBottom + 24 + Math.max(0, streets - 1) * GEO.lane
  const height = streetBottom + 20

  return {
    width,
    height,
    sources,
    components,
    outputs,
    wires,
    dots,
    junction: { x: GEO.busX, y: agents.length ? agents[agents.length - 1].outY : top },
    rails: { readX: GEO.readX, certX: GEO.certX, busX: GEO.busX, topY },
    inputs,
  }
}

/** Orthogonal path, square corners. */
export function plainPath(points: Point[]): string {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ")
}

type Segment = { x1: number; y1: number; x2: number; y2: number }

function segments(points: Point[]): Segment[] {
  const out: Segment[] = []
  for (let i = 1; i < points.length; i += 1) {
    out.push({ x1: points[i - 1][0], y1: points[i - 1][1], x2: points[i][0], y2: points[i][1] })
  }
  return out
}

/** Every crossing between a horizontal run of `wire` and a vertical run of another net. */
type Run = { net: string; points: Point[] }

export function crossings(wire: Run, all: Run[]): Point[] {
  const hits: Point[] = []
  const verticals = all
    .filter((o) => o.net !== wire.net)
    .flatMap((o) => segments(o.points))
    .filter((s) => s.x1 === s.x2)
  for (const h of segments(wire.points).filter((s) => s.y1 === s.y2)) {
    const lo = Math.min(h.x1, h.x2)
    const hi = Math.max(h.x1, h.x2)
    for (const v of verticals) {
      const vlo = Math.min(v.y1, v.y2)
      const vhi = Math.max(v.y1, v.y2)
      if (v.x1 > lo + GEO.hop && v.x1 < hi - GEO.hop && h.y1 > vlo && h.y1 < vhi) hits.push([v.x1, h.y1])
    }
  }
  return hits
}

/** Orthogonal path with square corners and a small hop over every crossing of another net. */
export function pathWithHops(wire: Run, all: Run[]): string {
  const hops = crossings(wire, all)
  const r = GEO.hop
  const parts: string[] = []
  wire.points.forEach(([x, y], i) => {
    if (i === 0) {
      parts.push(`M${x} ${y}`)
      return
    }
    const [px, py] = wire.points[i - 1]
    if (py === y && px !== x) {
      const dir = x > px ? 1 : -1
      const lo = Math.min(px, x)
      const hi = Math.max(px, x)
      const here = hops
        .filter(([hx, hy]) => hy === y && hx > lo && hx < hi)
        .map(([hx]) => hx)
        .sort((a, b) => (a - b) * dir)
      for (const hx of here) {
        parts.push(`H${hx - dir * r}`)
        parts.push(`A${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${hx + dir * r} ${y}`)
      }
      parts.push(`H${x}`)
    } else if (px === x) {
      parts.push(`V${y}`)
    } else {
      parts.push(`L${x} ${y}`)
    }
  })
  return parts.join(" ")
}

/** Wires and components lit when `focus` is hovered. */
const SOURCE_IDS = new Set<NodeId>(["marcelo", ...Object.values(SOURCE_ID)])

export function focusSet(focus: NodeId | null, wires: Array<{ id: string; kind: WireKind; ends: NodeId[] }>): { wires: Set<string>; nodes: Set<NodeId> } {
  const lit = new Set<string>()
  const nodes = new Set<NodeId>()
  if (!focus) return { wires: lit, nodes }
  nodes.add(focus)
  for (const w of wires) {
    if (!w.ends.includes(focus)) continue
    lit.add(w.id)
    // A rail is shared by everything on it: it lights, but does not pull its ends into focus.
    if (w.id.startsWith("rail:") && !w.id.includes(">")) continue
    // Sources come into focus only through their own stub, read tap or certify rail.
    const direct = w.id.startsWith("src:") || w.id.startsWith("rail:read>") || w.kind === "certify"
    for (const end of w.ends) if (direct || !SOURCE_IDS.has(end)) nodes.add(end)
  }
  return { wires: lit, nodes }
}
