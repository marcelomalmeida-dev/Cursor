/**
 * Builds' "Next Milestone" is free text that agents write in one long run: what shipped
 * with PR numbers and commit hashes, a preview URL, then what is left. This turns it into
 * short labelled lines so the build header reads at a glance.
 */

export type Segment =
  | { kind: "text"; text: string }
  /** text is the compact proof (PR numbers, hashes); full is the whole parenthesis. */
  | { kind: "ref"; text: string; full: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string }

export type MilestoneLine = {
  /** "Remaining (Task 8)" becomes label "Remaining", note "Task 8". */
  label: string | null
  note: string | null
  segments: Segment[]
  /** Comma lists after a to-do label become a checklist. */
  items: Segment[][] | null
}

const TODO_LABEL = /^(remaining|todo|to do|left|next|pending|open)\b/i
const URL_RE = /https?:\/\/[^\s)]+/g
const REF = /\b(?:PR\s?#\d+|#\d+|[0-9a-f]{7,40})\b/i
const CODE = /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g

/** Split on sentence ends, but not on the dots inside URLs, versions or file names. */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim().replace(/[.;]$/, ""))
    .filter(Boolean)
}

/** Split on top-level commas, " + " and " and " joins stay inside an item. */
export function listItems(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let current = ""
  for (const ch of text) {
    if (ch === "(") depth += 1
    if (ch === ")") depth = Math.max(0, depth - 1)
    if ((ch === "," || ch === ";") && depth === 0) {
      out.push(current)
      current = ""
      continue
    }
    current += ch
  }
  out.push(current)
  return out.map((s) => s.trim().replace(/^and\s+/i, "")).filter(Boolean)
}

export function shortHost(href: string): string {
  let host = href
  try {
    host = new URL(href).hostname
  } catch {
    host = href.replace(/^https?:\/\//, "").split("/")[0]
  }
  host = host.replace(/^www\./, "")
  if (host.length <= 24) return host
  // Long preview hosts (deploy hashes) read as their platform.
  return host.split(".").slice(-2).join(".")
}

function codeSplit(text: string): Segment[] {
  const out: Segment[] = []
  let last = 0
  for (const match of text.matchAll(CODE)) {
    const at = match.index ?? 0
    if (at > last) out.push({ kind: "text", text: text.slice(last, at) })
    out.push({ kind: "code", text: match[0] })
    last = at + match[0].length
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) })
  return out
}

/** "PR #4 ab214b8, PR #5 e79a05d, renamed at 8f66c97" reads as "PR #4 · PR #5 · 8f66c97". */
export function compactRef(text: string): string {
  const prs = [...text.matchAll(/PR\s?#(\d+)/gi)].map((m) => `PR #${m[1]}`)
  const withoutPrs = text.replace(/PR\s?#\d+\s*[0-9a-f]{0,40}/gi, "")
  const hashes = [...withoutPrs.matchAll(/\b[0-9a-f]{7,40}\b/gi)].map((m) => m[0].slice(0, 7))
  const tokens = [...prs, ...hashes]
  return tokens.length ? tokens.join(" · ") : text.trim()
}

/** Inline pieces: links by host, parentheses full of PRs and hashes as quiet refs, code names. */
export function segments(text: string): Segment[] {
  const out: Segment[] = []
  const pieces: Array<{ kind: "plain" | "link"; text: string }> = []
  let last = 0
  for (const match of text.matchAll(URL_RE)) {
    const at = match.index ?? 0
    if (at > last) pieces.push({ kind: "plain", text: text.slice(last, at) })
    pieces.push({ kind: "link", text: match[0].replace(/[.,;]+$/, "") })
    last = at + match[0].length
  }
  if (last < text.length) pieces.push({ kind: "plain", text: text.slice(last) })

  for (const piece of pieces) {
    if (piece.kind === "link") {
      out.push({ kind: "link", text: shortHost(piece.text), href: piece.text })
      continue
    }
    // Parentheses that carry PR numbers or hashes are proof, not reading text.
    let rest = piece.text
    const paren = /\s*\(([^()]*)\)/g
    let cursor = 0
    for (const match of rest.matchAll(paren)) {
      const at = match.index ?? 0
      if (!REF.test(match[1])) continue
      if (at > cursor) out.push(...codeSplit(rest.slice(cursor, at)))
      out.push({ kind: "ref", text: compactRef(match[1]), full: match[1].trim() })
      cursor = at + match[0].length
    }
    rest = rest.slice(cursor)
    if (rest) out.push(...codeSplit(rest))
  }
  return out
    .map((s) => (s.kind === "text" ? { ...s, text: s.text.replace(/\s+/g, " ") } : s))
    .filter((s) => s.text.trim() !== "")
}

export function milestoneLines(text: string | null | undefined): MilestoneLine[] {
  if (!text?.trim()) return []
  return sentences(text).map((sentence) => {
    const labelled = /^([A-Z][^:]{0,40}?)(?:\s*\(([^)]*)\))?:\s+(.+)$/.exec(sentence)
    if (!labelled) return { label: null, note: null, segments: segments(sentence), items: null }
    const [, label, note, body] = labelled
    const parts = listItems(body)
    const items = TODO_LABEL.test(label) && parts.length > 1 ? parts.map(segments) : null
    return {
      label: label.trim(),
      note: note?.trim() ?? null,
      segments: items ? [] : segments(body),
      items,
    }
  })
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-11-28" to "28 Nov"; the year shows only when the two ends differ in year. */
export function shortDay(day: string, withYear = false): string {
  const [y, m, d] = day.split("-")
  const label = `${Number(d)} ${MONTHS[Number(m) - 1] ?? m}`
  return withYear ? `${label} ${y}` : label
}

export function activeSpan(first: string | null, last: string | null): string | null {
  if (!first || !last) return null
  const years = first.slice(0, 4) !== last.slice(0, 4)
  if (first === last) return `Active ${shortDay(first)}`
  return `Active ${shortDay(first, years)} to ${shortDay(last, years)}`
}
