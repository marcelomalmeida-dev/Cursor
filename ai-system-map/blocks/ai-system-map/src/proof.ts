import { agentWriteCounts, marceloCertifications, writeTotal, type SystemRows } from "./metrics"
import type { SystemData } from "./useSystemData"

/** Writes by every agent plus Marcelo's certifications, last 30 days. */
export function proofWrites(rows: SystemRows, today: string): number {
  return writeTotal(agentWriteCounts(rows, "30", today), marceloCertifications(rows, "30", today))
}

export function proofRows(data: SystemData): { text: string; capped: boolean } {
  const sources = [data.memories, data.skills, data.lessons, data.logs, data.documents, data.builds, data.roadmap, data.posts]
  const capped = sources.some((source) => source.capped)
  const total = sources.reduce((sum, source) => sum + source.total, 0)
  return { text: capped ? "2.000+" : String(total), capped }
}
