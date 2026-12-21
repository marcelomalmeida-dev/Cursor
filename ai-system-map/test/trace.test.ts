import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sampleRows } from "../blocks/ai-system-map/src/sample.ts"
import {
  buildTrace,
  defaultBuildId,
  traceChain,
  visibleCards,
} from "../blocks/ai-system-map/src/trace.ts"
import type { SystemRows } from "../blocks/ai-system-map/src/metrics.ts"

const rows = sampleRows() as SystemRows

describe("buildTrace", () => {
  it("draws both edges when a log links a skill and a document", () => {
    const trace = buildTrace("interlock", rows)
    assert.ok(trace.edges.some((edge) => edge.id === "log-skill:log-i1:sk-blocks"))
    assert.ok(trace.edges.some((edge) => edge.id === "log-doc:log-i1:doc-plan"))
  })

  it("attaches a lesson to the skill it names", () => {
    const trace = buildTrace("interlock", rows)
    const edge = trace.edges.find((item) => item.id === "skill-lesson:sk-brand:le-brand")
    assert.ok(edge)
    assert.equal(edge?.from, "skill:sk-brand")
    assert.equal(edge?.to, "lesson:le-brand")
    assert.equal(
      trace.edges.some((item) => item.id === "skill-lesson:sk-blocks:le-brand"),
      false,
    )
  })

  it("finds a shared build through a skill and through a log that links two builds", () => {
    const trace = buildTrace("interlock", rows)
    const panel = trace.shared.find((item) => item.buildId === "panel")
    assert.ok(panel)
    assert.ok(panel?.shares.some((share) => share.startsWith("Skill")))
    assert.ok(panel?.shares.some((share) => share.startsWith("Log") || share.startsWith("Document")))
  })

  it("counts the selected build", () => {
    const trace = buildTrace("interlock", rows)
    assert.equal(trace.impact.logs, 57)
    assert.equal(trace.impact.docs, 3)
    assert.equal(trace.impact.roadmap, 3)
    assert.equal(trace.impact.done, 1)
    assert.equal(trace.impact.blocked, 1)
    assert.equal(trace.impact.skills, 3)
    assert.equal(trace.impact.lessons, 3)
    assert.ok(trace.impact.agents >= 2)
    assert.equal(trace.impact.from, "2026-11-22")
    assert.equal(trace.impact.to, "2026-12-20")
  })

  it("returns an empty list for a stage with no cards", () => {
    const empty: SystemRows = { ...rows, logs: [], documents: [], roadmap: [], skills: [], lessons: [] }
    const trace = buildTrace("dial", empty)
    for (const stage of trace.stages) {
      assert.ok(Array.isArray(stage.cards))
      if (stage.id !== "ship") assert.equal(stage.cards.length, 0)
    }
    assert.equal(trace.stages.find((stage) => stage.id === "plan")?.cards.length, 0)
  })

  it("caps a stage at 8 cards and reports the rest", () => {
    const trace = buildTrace("interlock", rows)
    const work = trace.stages.find((stage) => stage.id === "work")
    assert.ok(work)
    assert.equal(work?.cards.length, 57)
    const capped = visibleCards(work!.cards, false)
    assert.equal(capped.cards.length, 8)
    assert.equal(capped.hidden, 49)
    const panel = buildTrace("panel", rows).stages.find((stage) => stage.id === "work")
    assert.equal(panel?.cards.length, 35)
    assert.equal(visibleCards(work!.cards, true).hidden, 0)
  })

  it("walks a lesson back to the logs and documents on its chain", () => {
    const trace = buildTrace("panel", rows)
    const chain = traceChain("lesson:le-brand", trace.edges)
    assert.ok(chain.has("skill:sk-brand"))
    assert.ok(chain.has("log:log-p2"))
    assert.ok(chain.has("kdoc:doc-panel-note"))
  })

  it("defaults to the build with the most recent log", () => {
    assert.equal(defaultBuildId(rows), "panel")
  })
})
