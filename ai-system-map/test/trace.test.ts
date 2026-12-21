import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { normalizeAgent, normId, type SystemRows } from "../blocks/ai-system-map/src/metrics.ts"
import {
  buildTrace,
  buildsByStage,
  capCards,
  connected,
  defaultBuild,
  isJunctionBuild,
  stageFill,
} from "../blocks/ai-system-map/src/trace.ts"

function rows(partial: Partial<SystemRows>): SystemRows {
  return {
    memories: [],
    skills: [],
    lessons: [],
    logs: [],
    documents: [],
    builds: [],
    roadmap: [],
    ...partial,
  }
}

const build = (id: string, title: string, stage = "In Development") => ({
  id,
  title,
  stage,
  repoUrl: null,
  liveUrl: null,
  date: null,
})

const base = rows({
  builds: [build("a", "Interlock · agent-interlocks"), build("b", "Panel · Personal site", "Live / Shipped"), build("j", "Junction · Notion Vault", "Live / Shipped")],
  documents: [
    { id: "d1", title: "Spec", agent: "Claude", date: "2026-12-10", type: "PRD / Plan", buildIds: ["a"] },
    { id: "d2", title: "Naming", agent: "Claude", date: "2026-12-20", type: "Architecture", buildIds: ["a", "b"] },
    { id: "d3", title: "Soul", agent: "Claude", date: "2026-12-20", type: "Doc", buildIds: [] },
  ],
  skills: [
    { id: "s1", title: "Save skill", certification: "Draft", lastUpdated: "2026-12-06", lessonIds: ["l1"] },
    { id: "s2", title: "Brand", certification: "Needs Review", lastUpdated: "2026-12-21" },
  ],
  lessons: [
    { id: "l1", title: "Blue icons", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-06", skillIds: ["s1"] },
    { id: "l2", title: "Unrelated", agent: "Claude", certification: "Draft", certifiedBy: null, date: "2026-12-06", skillIds: [] },
  ],
  logs: [
    { id: "g1", title: "Entry created", agent: "Claude", status: "Done", date: "2026-12-10", action: "Build Milestone", buildIds: ["a"], skillIds: ["s1"], documentIds: ["d1"] },
    { id: "g2", title: "Adapter blocked", agent: "Claude", status: "Blocked", date: "2026-12-18", action: "Fix", buildIds: ["a"] },
    { id: "g3", title: "Site uses save skill", agent: "Gemini", status: "Done", date: "2026-12-08", buildIds: ["b"], skillIds: ["s1"] },
    { id: "g4", title: "Renamed", agent: "Gemini", status: "Done", date: "2026-12-20", buildIds: ["a", "b"], documentIds: ["d2", "d3"], skillIds: ["s2"] },
    { id: "g5", title: "Vault-wide schema change", agent: "Claude", status: "Done", date: "2026-12-01", system: "Docs & Vault", buildIds: [], skillIds: ["s1"] },
  ],
  roadmap: [
    { id: "r1", title: "Core", status: "Passed / Done", lastEdited: null, buildIds: ["a"], phase: "M0 · Setup", verification: "PR #4" },
    { id: "r2", title: "Adapter", status: "Blocked", lastEdited: null, buildIds: ["a"], phase: "Phase 2" },
    { id: "r3", title: "No phase yet", status: "Backlog", lastEdited: null, buildIds: ["a"] },
    { id: "r4", title: "Someone else's", status: "Backlog", lastEdited: null, buildIds: ["b"] },
  ],
})

describe("buildTrace", () => {
  const trace = buildTrace("a", base)
  assert.ok(trace)

  it("collects context from the build and from its logs", () => {
    const ids = trace.context.map((card) => card.rowId).sort()
    assert.deepEqual(ids, ["d1", "d2", "d3"])
    const soul = trace.context.find((card) => card.rowId === "d3")
    assert.ok(soul?.meta.includes("via logs"))
  })

  it("draws a log's document and skill edges", () => {
    const has = (from: string, to: string, kind: string) =>
      trace.edges.some((edge) => edge.from === from && edge.to === to && edge.kind === kind)
    assert.ok(has("document:d1", "log:g1", "informs"))
    assert.ok(has("log:g1", "skill:s1", "uses"))
    assert.ok(has("log:g4", "skill:s2", "uses"))
  })

  it("attaches lessons to the right skill, once", () => {
    assert.deepEqual(trace.lessons.map((card) => card.rowId), ["l1"])
    const corrects = trace.edges.filter((edge) => edge.kind === "corrects")
    assert.deepEqual(corrects, [{ from: "skill:s1", to: "lesson:l1", kind: "corrects" }])
  })

  it("finds junctions and the builds on the other side", () => {
    const keys = trace.junctions.map((card) => card.key).sort()
    // d2 is on both builds, s1 is used by Panel's log, s2 by a log that links both, d3 by that log too.
    assert.deepEqual(keys, ["document:d2", "document:d3", "skill:s1", "skill:s2"])
    assert.deepEqual(trace.shared.map((entry) => entry.build.id), ["b"])
    assert.equal(trace.shared[0].via.length, 4)
  })

  it("counts reach system-wide and here", () => {
    const save = trace.skills.find((card) => card.rowId === "s1")
    assert.equal(save?.logsHere, 1)
    assert.equal(save?.logsTotal, 3)
  })

  it("groups work by agent and roadmap by phase", () => {
    assert.deepEqual(trace.work.map((lane) => [lane.agent, lane.cards.length]), [["Claude", 2], ["Gemini", 1]])
    assert.deepEqual(trace.phases.map((group) => group.phase), ["M0 · Setup", "Phase 2", "No phase"])
  })

  it("only verifies done roadmap items with a PR or check", () => {
    const verifies = trace.edges.filter((edge) => edge.kind === "verifies")
    assert.deepEqual(verifies, [{ from: "roadmap:r1", to: "ship:a", kind: "verifies" }])
  })

  it("adds up the impact strip", () => {
    assert.equal(trace.impact.logs, 3)
    assert.equal(trace.impact.roadmap, 3)
    assert.equal(trace.impact.done, 1)
    assert.equal(trace.impact.blocked, 2)
    assert.equal(trace.impact.sharedBuilds, 1)
    assert.equal(trace.impact.first, "2026-12-10")
    assert.equal(trace.impact.last, "2026-12-20")
  })

  it("returns empty lists, not undefined, for an empty build", () => {
    const empty = buildTrace("x", rows({ builds: [build("x", "Idea build", "Idea")] }))
    assert.ok(empty)
    assert.deepEqual(empty.context, [])
    assert.deepEqual(empty.work, [])
    assert.deepEqual(empty.phases, [])
    assert.equal(empty.impact.first, null)
  })

  it("returns null for an unknown build", () => {
    assert.equal(buildTrace("nope", base), null)
  })
})

describe("Junction", () => {
  it("folds Vault-wide logs into the Junction build only", () => {
    assert.ok(isJunctionBuild(base.builds[2]))
    assert.ok(!isJunctionBuild(base.builds[0]))
    const junction = buildTrace("j", base)
    assert.equal(junction?.impact.logs, 1)
    assert.equal(junction?.vaultWide, true)
    const off = buildTrace("j", base, { vaultWide: false })
    assert.equal(off?.impact.logs, 0)
  })
})

describe("connected", () => {
  it("walks upstream and downstream without spreading sideways", () => {
    const trace = buildTrace("a", base)
    assert.ok(trace)
    const chain = connected("log:g1", trace.edges)
    assert.ok(chain.has("document:d1"))
    assert.ok(chain.has("skill:s1"))
    assert.ok(chain.has("lesson:l1"))
    // g4 shares nothing upstream with g1, so it stays dark.
    assert.ok(!chain.has("log:g4"))
  })
})

describe("helpers", () => {
  it("caps cards at eight with the rest behind more", () => {
    const list = Array.from({ length: 11 }, (_, i) => i)
    assert.deepEqual(capCards(list, false), { shown: list.slice(0, 8), hidden: 3 })
    assert.deepEqual(capCards(list, true), { shown: list, hidden: 0 })
  })

  it("orders builds by pipeline stage", () => {
    const groups = buildsByStage(base.builds)
    assert.deepEqual(groups.map((group) => group.stage), ["Live / Shipped", "In Development"])
  })

  it("defaults to the build with the latest log", () => {
    assert.equal(defaultBuild(base), "a")
  })

  it("fills the stage meter, live is four", () => {
    assert.equal(stageFill("Live / Shipped"), 4)
    assert.equal(stageFill("In Development"), 2)
    assert.equal(stageFill("Idea"), 1)
  })

  it("treats Gemini and Antigravity as one agent", () => {
    assert.equal(normalizeAgent("Antigravity"), "Gemini")
    assert.equal(normalizeAgent("Gemini"), "Gemini")
    assert.equal(normalizeAgent("Claude"), "Claude")
    assert.equal(normalizeAgent(null), null)
  })

  it("normalises page ids", () => {
    assert.equal(normId("43269D3C-E30A-81B5-B48E-E8D26C8CE4BF"), "43269d3ce30a81b5b48ee8d26c8ce4bf")
  })
})
