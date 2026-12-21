import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { SystemRows } from "../blocks/ai-system-map/src/metrics.ts"
import { normalizeAgent } from "../blocks/ai-system-map/src/metrics.ts"
import {
  GEO,
  wrapNote,
  buildSchematic,
  crossings,
  focusSet,
  layoutSchematic,
  pathWithHops,
  pinKey,
} from "../blocks/ai-system-map/src/schematic.ts"

const today = "2026-12-21"

const rows: SystemRows = {
  memories: [
    { id: "m1", title: "Fact", source: "Gemini", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-20" },
    { id: "m2", title: "Guess", source: "Claude", certification: "Needs Review", certifiedBy: null, date: "2026-10-01" },
  ],
  skills: [{ id: "s1", title: "Save skill", certification: "Draft", lastUpdated: "2026-12-06", lessonIds: ["l1"] }],
  lessons: [
    { id: "l1", title: "Blue icons", agent: "Claude", certification: "Certified", certifiedBy: "Marcelo", date: "2026-12-06", skillIds: ["s1"] },
  ],
  logs: [
    { id: "g1", title: "Entry", agent: "Claude", status: "Done", date: "2026-12-10", buildIds: ["b"], skillIds: ["s1"], documentIds: ["d1"] },
    { id: "g2", title: "Blocked", agent: "ChatGPT", status: "Blocked", date: "2026-12-18", buildIds: [] },
  ],
  documents: [{ id: "d1", title: "Spec", agent: "Claude", date: "2026-12-10", buildIds: ["b"] }],
  builds: [
    { id: "b", title: "Panel", stage: "Live / Shipped", repoUrl: "https://github.com/x/y", liveUrl: "https://mmalmeida.dev", date: null },
  ],
  roadmap: [{ id: "r1", title: "Core", status: "Passed / Done", lastEdited: null, buildIds: ["b"] }],
} as unknown as SystemRows

describe("buildSchematic", () => {
  const s = buildSchematic(rows, "30", today)

  it("lists Marcelo first, then every agent including both Grok agents", () => {
    assert.deepEqual(
      s.sources.map((x) => x.id),
      ["marcelo", "claude", "gemini", "notion-ai", "chatgpt", "grok-bot", "grok-build"],
    )
  })

  it("counts writes in the window and records where each agent has written", () => {
    const claude = s.sources.find((x) => x.id === "claude")!
    // g1, d1, l1 are in the last 30 days; m2 is older.
    assert.equal(claude.writes, 3)
    assert.deepEqual(claude.dests.sort(), ["documents", "lessons", "logs", "memories"])
    assert.equal(s.sources.find((x) => x.id === "notion-ai")!.split, "idle")
  })

  it("lays out eight components U1..U8 with properties as pins", () => {
    assert.deepEqual(
      s.components.map((c) => c.ref),
      ["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8"],
    )
    const logs = s.components.find((c) => c.id === "logs")!
    assert.equal(logs.led, "fault")
    assert.equal(logs.pins.find((p) => p.id === "build")!.note, "1 linked")
    assert.match(logs.pins.find((p) => p.id === "status")!.note, /1 done · 1 blocked/)
  })

  it("flags Needs Review on the certification pin", () => {
    const mem = s.components.find((c) => c.id === "memories")!
    assert.equal(mem.led, "fault")
    assert.equal(mem.pins.find((p) => p.id === "certification")!.fault, true)
  })

  it("wires relations pin to pin with ERD cardinality", () => {
    const rel = s.wires.filter((w) => w.kind === "relation")
    assert.equal(rel.length, 6)
    const logBuild = rel.find((w) => w.from === pinKey("logs", "build"))!
    assert.equal(logBuild.to, pinKey("builds", "logs"))
    assert.deepEqual(logBuild.card, ["n", "1"])
    assert.equal(logBuild.street, true)
  })

  it("adds one output connector per host that has a live build", () => {
    assert.deepEqual(
      s.outputs.map((o) => `${o.ref} ${o.name} ${o.count}`),
      ["J1 GitHub repos 1", "J2 mmalmeida.dev 1"],
    )
  })
})

describe("layoutSchematic", () => {
  const layout = layoutSchematic(buildSchematic(rows, "30", today))

  it("routes every wire with square corners only", () => {
    for (const w of layout.wires) {
      for (let i = 1; i < w.points.length; i += 1) {
        const [ax, ay] = w.points[i - 1]
        const [bx, by] = w.points[i]
        assert.ok(ax === bx || ay === by, `${w.id} has a diagonal run`)
      }
    }
  })

  it("keeps components in their columns without overlap", () => {
    for (const a of layout.components) {
      for (const b of layout.components) {
        if (a === b || a.column !== b.column) continue
        assert.ok(a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} overlaps ${b.id}`)
      }
    }
  })

  it("lands each relation on its pin terminals", () => {
    const w = layout.wires.find((x) => x.id === `${pinKey("lessons", "skill")}>${pinKey("skills", "lessons")}`)!
    const lessons = layout.components.find((c) => c.id === "lessons")!
    const skills = layout.components.find((c) => c.id === "skills")!
    assert.deepEqual(w.points[0], [lessons.x + lessons.w + GEO.stub, lessons.pinsAt.find((p) => p.id === "skill")!.y])
    assert.deepEqual(w.points.at(-1), [skills.x - GEO.stub, skills.pinsAt.find((p) => p.id === "lessons")!.y])
  })

  it("crosses to Product through an empty band of column 2, not under the board", () => {
    const bottom = Math.max(...layout.components.map((c) => c.y + c.h))
    const col2 = layout.components.filter((c) => c.column === 2)
    for (const pin of ["logs", "documents"]) {
      const wire = layout.wires.find((x) => x.id.startsWith(pinKey(pin as "logs", "build")))!
      assert.ok(Math.max(...wire.points.map((p) => p[1])) <= bottom)
      // The horizontal run across column 2 never passes through a module there.
      const runs = wire.points.slice(1).map((p, i) => [wire.points[i], p] as const).filter(([a, b]) => a[1] === b[1])
      for (const [a, b] of runs) {
        for (const c of col2) {
          const overlapsX = Math.min(a[0], b[0]) < c.x + c.w && Math.max(a[0], b[0]) > c.x
          const insideY = a[1] > c.y && a[1] < c.y + c.h
          assert.ok(!(overlapsX && insideY), `${pin} wire crosses ${c.id}`)
        }
      }
    }
  })

  it("puts the orange junction on the write bus", () => {
    assert.equal(layout.junction.x, layout.rails.busX)
  })

  it("puts dots only on shared nets", () => {
    assert.ok(layout.dots.length > 0)
    assert.ok(layout.dots.every((d) => ["write", "read", "certify"].includes(d.net) || d.net.startsWith("pin:")))
  })
})

describe("hops", () => {
  const a = { id: "a", kind: "relation" as const, net: "a", points: [[0, 10], [100, 10]] as Array<[number, number]>, arrow: false, dashed: false, ends: [] }
  const b = { id: "b", kind: "relation" as const, net: "b", points: [[50, 0], [50, 40]] as Array<[number, number]>, arrow: false, dashed: false, ends: [] }
  const c = { ...b, id: "c", net: "a" }

  it("finds a crossing between different nets", () => {
    assert.deepEqual(crossings(a, [a, b]), [[50, 10]])
  })

  it("ignores wires on the same net", () => {
    assert.deepEqual(crossings(a, [a, c]), [])
  })

  it("draws a hop arc over the crossing", () => {
    assert.equal(pathWithHops(a, [a, b]), "M0 10 H46 A4 4 0 0 1 54 10 H100")
  })
})

describe("focusSet", () => {
  const wires = [
    { id: "rail:write", kind: "write" as const, ends: ["logs", "memories", "claude", "gemini"] as never[] },
    { id: "src:claude>bus", kind: "write" as const, ends: ["claude", "logs"] as never[] },
    { id: "bus:write>pin:memories:source", kind: "write" as const, ends: ["memories", "gemini"] as never[] },
  ]

  it("lights a rail without pulling everything on it into focus", () => {
    const f = focusSet("logs", wires)
    assert.ok(f.wires.has("rail:write"))
    assert.ok(f.nodes.has("claude"))
    assert.ok(!f.nodes.has("memories"))
    assert.ok(!f.nodes.has("gemini"))
  })

  it("returns nothing without focus", () => {
    assert.equal(focusSet(null, wires).wires.size, 0)
  })
})

describe("text fit", () => {
  it("wraps long state notes on their separators so nothing leaves the module", () => {
    const lines = wrapNote("12 done · 9 active · 11 QA · 32 backlog", 160)
    assert.ok(lines.length > 1)
    assert.equal(lines.join(" · "), "12 done · 9 active · 11 QA · 32 backlog")
    for (const line of lines) assert.ok(line.length * 6.8 <= 160)
  })

  it("puts a long note under its label", () => {
    const layout = layoutSchematic(buildSchematic(rows, "30", today))
    const mem = layout.components.find((c) => c.id === "memories")!
    assert.ok(mem.pinsAt.find((p) => p.id === "certification")!.lines)
  })
})

describe("Grok", () => {
  it("maps Grok Bot and Grok Build to their own agents", () => {
    assert.equal(normalizeAgent("Grok Build"), "Grok Build")
    assert.equal(normalizeAgent("Grok"), "Grok Bot")
    assert.equal(normalizeAgent("Grok Bot"), "Grok Bot")
  })
})

describe("Posts source", () => {
  it("is left out when Posts is not bound", () => {
    const s = buildSchematic({ ...rows, posts: undefined }, "30", today)
    assert.ok(!s.components.some((c) => c.id === "posts"))
  })

  it("adds a Posts component on the write bus and credits Grok Bot", () => {
    const withPosts: SystemRows = {
      ...rows,
      posts: [{ id: "p1", title: "X post", agent: "Grok Bot", state: "Publicado", date: today }],
    }
    const s = buildSchematic(withPosts, "30", today)
    const posts = s.components.find((c) => c.id === "posts")
    assert.ok(posts)
    assert.equal(posts?.column, 1)
    const grok = s.sources.find((src) => src.id === "grok-bot")
    assert.deepEqual(grok?.dests, ["posts"])
    assert.equal(grok?.writes, 1)
    assert.ok(s.wires.some((w) => w.from === "bus:write" && w.to === "pin:posts:agent"))
    const layout = layoutSchematic(s)
    assert.ok(layout.height > layoutSchematic(buildSchematic(rows, "30", today)).height)
  })
})

describe("planned hub pieces from the Junction roadmap", () => {
  const withItems = (status: string): SystemRows => ({
    ...rows,
    roadmap: [
      ...rows.roadmap,
      { id: "r-brief", title: "Live brief: State of Today page", status, lastEdited: today, buildIds: [] },
      { id: "r-intake", title: "Intake: outside sources feed the Vault", status, lastEdited: today, buildIds: [] },
    ],
  })

  it("shows nothing when the roadmap has no such items", () => {
    const s = buildSchematic(rows, "30", today)
    assert.ok(!s.components.some((c) => c.id === "brief"))
    assert.equal(s.inputs.length, 0)
    assert.equal(layoutSchematic(s).inputs, null)
  })

  it("draws the brief and inputs as planned while the items are open", () => {
    const s = buildSchematic(withItems("Backlog"), "30", today)
    const brief = s.components.find((c) => c.id === "brief")
    assert.equal(brief?.planned, true)
    assert.equal(brief?.column, 2)
    assert.ok(s.inputs.every((i) => i.state !== "live"))
    assert.equal(s.inputs.find((i) => i.id === "slack")?.state, "not connected")
    const layout = layoutSchematic(s)
    const soul = layout.components.find((c) => c.id === "soul")!
    const placedBrief = layout.components.find((c) => c.id === "brief")!
    const skills = layout.components.find((c) => c.id === "skills")!
    assert.ok(placedBrief.y >= soul.y + soul.h)
    assert.ok(skills.y >= placedBrief.y + placedBrief.h)
    const lastSource = layout.sources[layout.sources.length - 1]
    assert.ok(layout.inputs && layout.inputs.y > lastSource.y + lastSource.h)
  })

  it("turns live only when the items are done", () => {
    const s = buildSchematic(withItems("Passed / Done"), "30", today)
    assert.equal(s.components.find((c) => c.id === "brief")?.planned, false)
    assert.equal(s.inputs.find((i) => i.id === "github")?.state, "live")
  })
})
