import { NODES, EDGES, type NodeId } from "./graph"
import {
  AGENTS,
  agentWriteCounts,
  dayOf,
  inWindow,
  latestRows,
  marceloCertifications,
  type ActivityWindow,
  type SystemRows,
} from "./metrics"

type Props = {
  selected: NodeId
  rows: SystemRows
  window: ActivityWindow
  today: string
  preview: boolean
  onOpen: (pageId: string) => void
  onOpenDatabase: (url: string) => void
}

export function Detail({
  selected,
  rows,
  window,
  today,
  preview,
  onOpen,
  onOpenDatabase,
}: Props) {
  const node = NODES.find((item) => item.id === selected)
  if (!node) return null
  const relations = EDGES.filter(
    (edge) =>
      (edge.kind === "relation" || edge.kind === "loop" || edge.kind === "deploy" || edge.kind === "export") &&
      (edge.from === selected || edge.to === selected),
  )
  const writes = agentWriteCounts(rows, window, today)
  const certified = marceloCertifications(rows, window, today)

  return (
    <aside className="detail" aria-label={`${node.label} details`}>
      <p className="kicker">{node.label}</p>
      <p className="detail-purpose">{node.purpose}</p>

      {relations.length > 0 && (
        <section>
          <h2>Relations</h2>
          <ul>
            {relations.map((edge) => {
              const other = edge.from === selected ? edge.to : edge.from
              const otherNode = NODES.find((item) => item.id === other)
              return (
                <li key={edge.id}>
                  {edge.label ?? edge.kind} · {otherNode?.label ?? other}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {node.kind === "agent" && (
        <AgentDetail
          agent={node.label}
          rows={rows}
          window={window}
          today={today}
          writes={writes[node.label as (typeof AGENTS)[number]]}
          onOpen={onOpen}
        />
      )}

      {node.kind === "person" && (
        <section>
          <h2>Certified in this window</h2>
          <p className="mono">
            {certified.memories} memories · {certified.lessons} lessons
          </p>
        </section>
      )}

      {selected === "builds" && (
        <section>
          <h2>Builds</h2>
          <ul className="build-list">
            {rows.builds.map((build) => (
              <li key={build.id}>
                <button type="button" onClick={() => onOpen(build.id)}>
                  {build.title}
                </button>
                <span className="mono">{build.stage ?? "No stage"}</span>
                {build.repoUrl && (
                  <a href={build.repoUrl} target="_blank" rel="noreferrer">
                    Repo
                  </a>
                )}
                {build.liveUrl && (
                  <a href={build.liveUrl} target="_blank" rel="noreferrer">
                    Live
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {node.notionUrl && (
        <button
          type="button"
          className="open-notion"
          onClick={() => onOpenDatabase(node.notionUrl!)}
        >
          Open in Notion
        </button>
      )}
      {preview && node.notionUrl && (
        <p className="muted">Preview cannot open Notion. The live block can.</p>
      )}
    </aside>
  )
}

function AgentDetail({
  agent,
  rows,
  window,
  today,
  writes,
  onOpen,
}: {
  agent: string
  rows: SystemRows
  window: ActivityWindow
  today: string
  writes: { memories: number; logs: number; documents: number; lessons: number; posts: number } | undefined
  onOpen: (pageId: string) => void
}) {
  const latest = latestRows(
    [
      ...rows.memories
        .filter((row) => row.source === agent && inWindow(row.date, window, today))
        .map((row) => ({ id: row.id, title: row.title, date: row.date })),
      ...rows.logs
        .filter((row) => row.agent === agent && inWindow(row.date, window, today))
        .map((row) => ({ id: row.id, title: row.title, date: row.date })),
      ...rows.documents
        .filter((row) => row.agent === agent && inWindow(row.date, window, today))
        .map((row) => ({ id: row.id, title: row.title, date: row.date })),
      ...rows.lessons
        .filter((row) => row.agent === agent && inWindow(row.date, window, today))
        .map((row) => ({ id: row.id, title: row.title, date: row.date })),
      ...(rows.posts ?? [])
        .filter((row) => row.agent === agent && inWindow(row.date, window, today))
        .map((row) => ({ id: row.id, title: row.title, date: row.date })),
    ],
    5,
  )

  return (
    <section>
      <h2>Reads</h2>
      <p>Soul, Skills, Lessons, Memories</p>
      <h2>Wrote in this window</h2>
      <p className="mono">
        {writes
          ? `${writes.memories} memories · ${writes.logs} logs · ${writes.documents} documents · ${writes.lessons} lessons${writes.posts ? ` · ${writes.posts} posts` : ""}`
          : "No writes"}
      </p>
      <h2>Latest rows</h2>
      {latest.length === 0 ? (
        <p className="muted">No rows in this window.</p>
      ) : (
        <ul>
          {latest.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => onOpen(row.id)}>
                {row.title}
              </button>
              <span className="mono">{dayOf(row.date) ?? "No date"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
