import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  agentWriteCounts,
  allCertified,
  certificationSplit,
  countCapped,
  deploySummary,
  formatTotal,
  hostGroup,
  ledState,
  marceloCertifications,
  type SystemRows,
} from "../blocks/ai-system-map/src/metrics.ts"

const today = "2026-12-21"

describe("hostGroup", () => {
  it("groups the live hosts named in the brief", () => {
    assert.equal(hostGroup("https://mmalmeida.dev/work"), "mmalmeida.dev")
    assert.equal(hostGroup("https://www.mmalmeida.dev"), "mmalmeida.dev")
    assert.equal(hostGroup("https://ai-map.vercel.app"), "vercel.app")
    assert.equal(hostGroup("https://app.notion.com/p/abc"), "notion")
    assert.equal(
      hostGroup("https://github.com/marcelomalmeida-dev/Cursor/releases/tag/v1"),
      "github-releases",
    )
  })

  it("does not treat a plain GitHub repo as a release", () => {
    assert.equal(hostGroup("https://github.com/marcelomalmeida-dev/Cursor"), "other")
    assert.equal(hostGroup(null), null)
  })
})

describe("deploySummary", () => {
  it("counts repos and live hosts separately", () => {
    const summary = deploySummary([
      {
        id: "1",
        title: "Dial",
        stage: "Live / Shipped",
        repoUrl: "https://github.com/marcelomalmeida-dev/Cursor",
        liveUrl: "https://mmalmeida.dev",
        date: "2026-12-01",
        description: null,
        nextMilestone: null,
        releaseTarget: null,
      },
      {
        id: "2",
        title: "Preview",
        stage: "In Development",
        repoUrl: null,
        liveUrl: "https://preview.vercel.app",
        date: "2026-12-02",
        description: null,
        nextMilestone: null,
        releaseTarget: null,
      },
    ])
    assert.equal(summary.repos, 1)
    assert.equal(summary.hosts["mmalmeida.dev"], 1)
    assert.equal(summary.hosts["vercel.app"], 1)
  })
})

describe("agent writes", () => {
  const rows: SystemRows = {
    memories: [
      {
        id: "m1",
        title: "Pref",
        source: "Claude",
        certification: "Certified",
        certifiedBy: "Marcelo",
        date: "2026-12-20",
      },
      {
        id: "m2",
        title: "Old",
        source: "Gemini",
        certification: "Draft",
        certifiedBy: null,
        date: "2026-10-01",
      },
    ],
    skills: [],
    lessons: [
      {
        id: "l1",
        title: "Correction",
        agent: "Claude",
        certification: "Certified",
        certifiedBy: "Marcelo",
        date: "2026-12-18",
        skillIds: [],
        enforcedBy: null,
      },
    ],
    logs: [
      {
        id: "g1",
        title: "Ship",
        agent: "Gemini",
        status: "Done",
        date: "2026-12-19",
        action: "Build Milestone",
        buildIds: [],
        skillIds: [],
        documentIds: [],
      },
      {
        id: "g2",
        title: "Other",
        agent: "Other",
        status: "Done",
        date: "2026-12-19",
        action: null,
        buildIds: [],
        skillIds: [],
        documentIds: [],
      },
      {
        id: "g3",
        title: "Antigravity write",
        agent: "Antigravity",
        status: "Done",
        date: "2026-12-19",
        action: null,
        buildIds: [],
        skillIds: [],
        documentIds: [],
      },
    ],
    documents: [
      {
        id: "d1",
        title: "Plan",
        agent: "ChatGPT",
        date: "2026-12-10",
        type: "PRD / Plan",
        buildIds: [],
      },
    ],
    builds: [],
    roadmap: [],
  }

  it("counts each agent by destination inside the window", () => {
    const counts = agentWriteCounts(rows, "30", today)
    assert.deepEqual(counts.Claude, {
      memories: 1,
      logs: 0,
      documents: 0,
      lessons: 1,
    })
    assert.equal(counts.Gemini.logs, 2)
    assert.equal(counts.Other.logs, 1)
    assert.equal(counts.Gemini.memories, 0)
    assert.equal(counts.ChatGPT.documents, 1)
    assert.equal(counts["Notion AI"].logs, 0)
  })

  it("counts Marcelo certifications separately", () => {
    assert.deepEqual(marceloCertifications(rows, "30", today), {
      memories: 1,
      lessons: 1,
    })
  })

  it("drops rows outside a 7-day window", () => {
    const counts = agentWriteCounts(rows, "7", today)
    assert.equal(counts.ChatGPT.documents, 0)
    assert.equal(counts.Claude.memories, 1)
  })
})

describe("total cap", () => {
  it("shows 2.000+ once a source reaches the cap", () => {
    assert.equal(formatTotal(214, false), "214")
    assert.equal(formatTotal(2000, true), "2.000+")
    assert.equal(countCapped(1999), false)
    assert.equal(countCapped(2000), true)
  })
})

describe("LED state", () => {
  it("signals attention before any other state", () => {
    assert.equal(
      ledState({ touched: 4, needsAttention: true, certified: true }),
      "signal",
    )
  })

  it("marks a fully certified database", () => {
    const split = certificationSplit([
      { certification: "Certified" },
      { certification: "Certified" },
    ])
    assert.equal(allCertified(split, 2), true)
    assert.equal(ledState({ touched: 0, needsAttention: false, certified: true }), "certified")
  })

  it("is active when rows were touched and off when none were", () => {
    assert.equal(ledState({ touched: 2, needsAttention: false }), "active")
    assert.equal(ledState({ touched: 0, needsAttention: false }), "off")
  })

  it("treats Needs Review as attention", () => {
    const split = certificationSplit([
      { certification: "Certified" },
      { certification: "Needs Review" },
    ])
    assert.equal(split.needsReview, 1)
    assert.equal(allCertified(split, 2), false)
  })
})
