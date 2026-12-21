import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { activeSpan, milestoneLines, sentences, shortHost } from "../blocks/ai-system-map/src/headText.ts"

const PANEL =
  "Tasks 1-7 shipped (PR #4 ab214b8, PR #5 e79a05d, junction-starter renamed and private at 8f66c97). Unlocked preview: https://mmalmeida-gxtpqnz4g-marcelo21almeida-4171.vercel.app. Remaining (Task 8): flip SITE_COMING_SOON to false, run iPhone/Safari + production curl checks, publish junction-starter."

describe("next milestone text", () => {
  it("splits sentences but not URLs", () => {
    assert.equal(sentences(PANEL).length, 3)
  })

  it("turns the Panel milestone into three labelled lines", () => {
    const [done, preview, remaining] = milestoneLines(PANEL)
    assert.equal(done.label, null)
    assert.deepEqual(done.segments.map((s) => s.kind), ["text", "ref"])
    assert.equal(done.segments[0].text, "Tasks 1-7 shipped")
    assert.equal(done.segments[1].text, "PR #4 · PR #5 · 8f66c97")
    assert.equal(preview.label, "Unlocked preview")
    assert.equal(preview.segments[0].kind, "link")
    assert.equal(preview.segments[0].text, "vercel.app")
    assert.equal(remaining.label, "Remaining")
    assert.equal(remaining.note, "Task 8")
    assert.equal(remaining.items?.length, 3)
    assert.ok(remaining.items?.[0].some((s) => s.kind === "code" && s.text === "SITE_COMING_SOON"))
  })

  it("keeps plain milestones as one line", () => {
    const lines = milestoneLines("GitHub adapter behind the same rules")
    assert.equal(lines.length, 1)
    assert.equal(lines[0].items, null)
  })

  it("keeps short hosts and dates readable", () => {
    assert.equal(shortHost("https://mmalmeida.dev/builds"), "mmalmeida.dev")
    assert.equal(activeSpan("2026-11-28", "2026-12-21"), "Active 28 Nov to 21 Dec")
    assert.equal(activeSpan("2025-12-30", "2026-01-02"), "Active 30 Dec 2025 to 2 Jan 2026")
  })
})
