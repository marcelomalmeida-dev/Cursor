import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import { agentLabel, type BuildRow, type SystemRows } from "./metrics"
import {
  buildTrace,
  buildsByStage,
  capCards,
  connected,
  isJunctionBuild,
  logCounts,
  stageFill,
  type Lane,
  type Tone,
  type Trace,
  type TraceCard,
  type TraceEdge,
} from "./trace"
import { Wires, type WireSpec } from "./Wires"

type Props = {
  rows: SystemRows
  buildId: string | null
  onBuild: (id: string) => void
  onOpen: (pageId: string) => void
  loading: boolean
  /** Preview only: start with this card hovered so screenshots show a lit chain. */
  initialHover?: string
  /** Preview only: start with this card selected. */
  initialSelect?: string
}

export function TraceView({ rows, buildId, onBuild, onOpen, loading, initialHover, initialSelect }: Props) {
  const [hover, setHover] = useState<string | null>(initialHover ?? null)
  const [selected, setSelected] = useState<string | null>(initialSelect ?? null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [vaultWide, setVaultWide] = useState(true)
  const flowRef = useRef<HTMLDivElement>(null)
  const jmapRef = useRef<HTMLDivElement>(null)

  const build = rows.builds.find((row) => row.id === buildId)
  const junctionBuild = isJunctionBuild(build)
  const trace = useMemo(
    () => (buildId ? buildTrace(buildId, rows, { vaultWide: junctionBuild && vaultWide }) : null),
    [buildId, rows, junctionBuild, vaultWide],
  )
  const refs = useMemo(() => (trace ? refDesignators(trace) : new Map<string, string>()), [trace])
  const cardsByKey = useMemo(() => (trace ? allCards(trace) : new Map<string, TraceCard>()), [trace])

  // A new build clears the selection.
  const [lastBuild, setLastBuild] = useState(buildId)
  if (lastBuild !== buildId) {
    setLastBuild(buildId)
    setSelected(null)
  }

  const focus = hover ?? selected
  const lit = useMemo(() => {
    if (!focus || !trace) return null
    const set = connected(focus, trace.edges)
    // A junction also lights the builds on the other side, and a build its junctions.
    for (const card of trace.junctions) {
      if (card.key === focus) for (const id of card.sharedWith) set.add(`build:${id}`)
      if (focus.startsWith("build:") && card.sharedWith.includes(focus.slice(6))) {
        set.add(card.key)
        for (const key of connected(card.key, trace.edges)) set.add(key)
      }
    }
    return set
  }, [focus, trace])

  if (!trace) {
    return (
      <section className="trace">
        <BuildPicker rows={rows} value={buildId} onChange={onBuild} />
        <p className="empty">{loading ? "Loading builds…" : "No build to trace yet."}</p>
      </section>
    )
  }

  const toggle = (group: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })

  const select = (key: string | null) => setSelected((current) => (key === null || current === key ? null : key))

  const cardProps: CardHandlers = {
    lit,
    focus,
    selected,
    refs,
    setHover,
    select,
  }

  const flowEdges: WireSpec[] = trace.edges.map((edge) => wireOf(edge, lit))
  const jmapEdges: WireSpec[] = trace.junctions.flatMap((card) =>
    card.sharedWith.map((id) => wireOf({ from: card.key, to: `build:${id}`, kind: "shared" }, lit)),
  )
  const flowVersion = `${trace.build.id}|${[...expanded].join(",")}|${vaultWide}|${selected ? 1 : 0}`
  const picked = selected ? cardsByKey.get(selected) : undefined

  return (
    <section
      className="trace"
      onMouseLeave={() => setHover(null)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setSelected(null)
      }}
    >
      <BuildPicker rows={rows} value={trace.build.id} onChange={onBuild} />
      <TraceHead trace={trace} />

      {junctionBuild && (
        <label className="vault-toggle">
          <input type="checkbox" checked={vaultWide} onChange={(e) => setVaultWide(e.target.checked)} />
          Include Vault-wide logs (no build linked, System is Docs &amp; Vault)
        </label>
      )}

      <div className={`trace-body${picked ? " has-inspector" : ""}`}>
        <div className="sheet">
          <div className={`flow${lit ? " has-lit" : ""}`} ref={flowRef} onMouseLeave={() => setHover(null)}>
            <Wires edges={flowEdges} version={flowVersion} />

            <Column index="01" label="Context" note="Documents that fed the work">
              <Cards group="context" cards={trace.context} empty="No documents linked yet" expanded={expanded} toggle={toggle} {...cardProps} />
            </Column>

            <Column index="02" label="Work" note="Logs, one lane per agent">
              {trace.work.length === 0 && <p className="empty">No logs linked yet</p>}
              {trace.work.map((lane) => (
                <LaneBlock key={lane.agent} lane={lane} expanded={expanded} toggle={toggle} {...cardProps} />
              ))}
            </Column>

            <Column index="03" label="Junction" note="Skills it ran through, lessons on them">
              <Cards group="skills" cards={trace.skills} empty="No skills linked from these logs" expanded={expanded} toggle={toggle} {...cardProps} />
              {trace.lessons.length > 0 && <p className="group-label">Lessons</p>}
              <Cards group="lessons" cards={trace.lessons} empty="" expanded={expanded} toggle={toggle} {...cardProps} />
            </Column>

            <Column index="04" label="Delivery" note="Stage and roadmap by phase">
              <Card card={trace.ship} {...cardProps} />
              {trace.phases.length === 0 && <p className="empty">No roadmap items yet</p>}
              {trace.phases.map((group) => (
                <div key={group.phase} className="phase">
                  <p className="group-label">{group.phase}</p>
                  <Cards group={`phase:${group.phase}`} cards={group.cards} empty="" expanded={expanded} toggle={toggle} {...cardProps} />
                </div>
              ))}
            </Column>
          </div>

          <JunctionMap trace={trace} edges={jmapEdges} containerRef={jmapRef} onBuild={onBuild} {...cardProps} />

          <TitleBlock name={shortName(trace.build.title)} cards={cardsByKey.size} />
        </div>

        {picked && (
          <Inspector
            card={picked}
            refName={refs.get(picked.key) ?? ""}
            trace={trace}
            rows={rows}
            cardsByKey={cardsByKey}
            refs={refs}
            onSelect={(key) => setSelected(key)}
            onClose={() => setSelected(null)}
            onOpen={onOpen}
            onBuild={onBuild}
          />
        )}
      </div>

      <Legend />
    </section>
  )
}

const KIND_PREFIX: Record<TraceCard["kind"], string> = {
  document: "D",
  log: "L",
  skill: "S",
  lesson: "K",
  roadmap: "R",
  ship: "B",
}

const KIND_LABEL: Record<TraceCard["kind"], string> = {
  document: "Document",
  log: "Log",
  skill: "Skill",
  lesson: "Lesson",
  roadmap: "Roadmap item",
  ship: "Build",
}

/** Reference designators, numbered in reading order like parts on a sheet. */
function refDesignators(trace: Trace): Map<string, string> {
  const refs = new Map<string, string>()
  const count: Record<string, number> = {}
  const add = (card: TraceCard) => {
    if (refs.has(card.key)) return
    const prefix = KIND_PREFIX[card.kind]
    count[prefix] = (count[prefix] ?? 0) + 1
    refs.set(card.key, `${prefix}${count[prefix]}`)
  }
  trace.context.forEach(add)
  trace.work.forEach((lane) => lane.cards.forEach(add))
  trace.skills.forEach(add)
  trace.lessons.forEach(add)
  add(trace.ship)
  trace.phases.forEach((group) => group.cards.forEach(add))
  trace.junctions.forEach(add)
  return refs
}

function allCards(trace: Trace): Map<string, TraceCard> {
  const map = new Map<string, TraceCard>()
  const add = (card: TraceCard) => map.set(card.key, card)
  trace.context.forEach(add)
  trace.work.forEach((lane) => lane.cards.forEach(add))
  trace.skills.forEach(add)
  trace.lessons.forEach(add)
  add(trace.ship)
  trace.phases.forEach((group) => group.cards.forEach(add))
  trace.junctions.forEach(add)
  return map
}

function wireOf(edge: TraceEdge, lit: Set<string> | null): WireSpec {
  const active = Boolean(lit && lit.has(edge.from) && lit.has(edge.to))
  return { from: edge.from, to: edge.to, kind: edge.kind, active, dim: Boolean(lit) && !active }
}

type CardHandlers = {
  lit: Set<string> | null
  focus: string | null
  selected: string | null
  refs: Map<string, string>
  setHover: (key: string | null) => void
  select: (key: string | null) => void
}

function BuildPicker({
  rows,
  value,
  onChange,
}: {
  rows: SystemRows
  value: string | null
  onChange: (id: string) => void
}) {
  const groups = useMemo(() => buildsByStage(rows.builds), [rows.builds])
  const counts = useMemo(() => logCounts(rows), [rows])
  const busiest = useMemo(
    () =>
      [...rows.builds]
        .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
        .filter((build) => (counts.get(build.id) ?? 0) > 0)
        .slice(0, 5),
    [rows.builds, counts],
  )
  return (
    <div className="picker">
      <label className="picker-field">
        <span className="picker-label">Build</span>
        <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          {!value && <option value="">Pick a build</option>}
          {groups.map((group) => (
            <optgroup key={group.stage} label={group.stage}>
              {group.builds.map((build) => (
                <option key={build.id} value={build.id}>
                  {build.title} ({counts.get(build.id) ?? 0} logs)
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {busiest.length > 0 && (
        <div className="quick" role="group" aria-label="Most active builds">
          <span className="picker-label">Most active</span>
          {busiest.map((build) => (
            <button
              key={build.id}
              type="button"
              className={build.id === value ? "chip on" : "chip"}
              aria-pressed={build.id === value}
              onClick={() => onChange(build.id)}
            >
              {shortName(build.title)}
              <span className="chip-count">{counts.get(build.id) ?? 0}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function shortName(title: string): string {
  return title.split(" · ")[0]
}

function TraceHead({ trace }: { trace: Trace }) {
  const { build, impact } = trace
  const [name, ...rest] = build.title.split(" · ")
  const span =
    impact.first && impact.last
      ? impact.first === impact.last
        ? impact.first
        : `${impact.first} to ${impact.last}`
      : "no dates"
  return (
    <header className="trace-head">
      <p className="stage-line">
        <StageMeter stage={build.stage} />
        <span>{build.stage ?? "No stage"}</span>
        {build.type && <span className="muted">· {build.type}</span>}
      </p>
      <h2>
        {name}
        {rest.length > 0 && <span className="former"> · {rest.join(" · ")}</span>}
      </h2>
      {build.description && <p className="desc">{build.description}</p>}
      <dl className="impact">
        <Stat value={impact.documents} label="context docs" />
        <Stat value={impact.logs} label={`logs by ${impact.agents} ${impact.agents === 1 ? "agent" : "agents"}`} />
        <Stat value={impact.skills} label="skills" />
        <Stat value={impact.sharedBuilds} label="builds reached" tone={impact.sharedBuilds > 0 ? "cool" : undefined} />
        <Stat
          value={`${impact.done}/${impact.roadmap}`}
          label="roadmap done"
          tone={impact.roadmap > 0 && impact.done === impact.roadmap ? "pass" : undefined}
        />
        {impact.blocked > 0 && <Stat value={impact.blocked} label="blocked" tone="fault" />}
      </dl>
      <p className="span-line">
        Active {span}
        {build.nextMilestone && <> · Next: {build.nextMilestone}</>}
      </p>
    </header>
  )
}

function Stat({ value, label, tone }: { value: number | string; label: string; tone?: "cool" | "pass" | "fault" }) {
  return (
    <div className={`stat${tone ? ` is-${tone}` : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

export function StageMeter({ stage }: { stage: string | null }) {
  const filled = stageFill(stage)
  const live = stage === "Live / Shipped"
  return (
    <span className={`meter${live ? " is-live" : ""}`} aria-label={`${filled} of 4`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={i < filled ? (filled === 2 ? "on half" : "on") : ""} />
      ))}
    </span>
  )
}

function Column({ index, label, note, children }: { index: string; label: string; note: string; children: ReactNode }) {
  return (
    <div className="col">
      <p className="col-label">
        <span className="col-index">{index}</span> {label}
      </p>
      <p className="col-note">{note}</p>
      <div className="col-body">{children}</div>
    </div>
  )
}

function LaneBlock({
  lane,
  expanded,
  toggle,
  ...handlers
}: { lane: Lane; expanded: Set<string>; toggle: (group: string) => void } & CardHandlers) {
  return (
    <div className="lane">
      <p className="lane-label">
        <span>{agentLabel(lane.agent)}</span>
        <span className="muted">{lane.cards.length}</span>
      </p>
      <Cards group={`lane:${lane.agent}`} cards={lane.cards} empty="" expanded={expanded} toggle={toggle} {...handlers} />
    </div>
  )
}

function Cards({
  group,
  cards,
  empty,
  expanded,
  toggle,
  ...handlers
}: {
  group: string
  cards: TraceCard[]
  empty: string
  expanded: Set<string>
  toggle: (group: string) => void
} & CardHandlers) {
  const { shown, hidden } = capCards(cards, expanded.has(group), 5)
  const shownKeys = new Set(shown.map((card) => card.key))
  const hiddenLit = handlers.lit
    ? cards.filter((card) => !shownKeys.has(card.key) && handlers.lit?.has(card.key)).length
    : 0
  if (cards.length === 0) return empty ? <p className="empty">{empty}</p> : null
  return (
    <>
      {shown.map((card) => (
        <Card key={card.key} card={card} {...handlers} />
      ))}
      {(hidden > 0 || expanded.has(group)) && cards.length > 5 && (
        <button type="button" className="more" onClick={() => toggle(group)}>
          {hidden > 0 ? `+${hidden} more` : "Show fewer"}
          {hiddenLit > 0 && <span className="more-lit"> · {hiddenLit} on this chain</span>}
        </button>
      )}
    </>
  )
}

function ledClass(tone: Tone): string {
  return `led led-${tone}`
}

function cardState(key: string, { lit, focus, selected }: Pick<CardHandlers, "lit" | "focus" | "selected">): string {
  const parts: string[] = []
  if (lit) parts.push(lit.has(key) ? (focus === key ? "is-focus" : "is-lit") : "is-dim")
  if (selected === key) parts.push("is-selected")
  return parts.length ? ` ${parts.join(" ")}` : ""
}

function Card({ card, ...handlers }: { card: TraceCard } & CardHandlers) {
  const { refs, setHover, select } = handlers
  const isLog = card.kind === "log"
  const junction = card.sharedWith.length > 0
  const ref = refs.get(card.key) ?? ""
  return (
    <div
      className={`card card-${card.kind}${cardState(card.key, handlers)}${junction ? " is-junction" : ""}`}
      data-key={card.key}
      role="button"
      tabIndex={0}
      aria-pressed={handlers.selected === card.key}
      aria-label={`${ref} ${KIND_LABEL[card.kind]}: ${card.title}`}
      onMouseEnter={() => setHover(card.key)}
      onFocus={() => setHover(card.key)}
      onClick={() => select(card.key)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          select(card.key)
        }
      }}
    >
      <p className="card-head">
        <span className="ref">{ref}</span>
        <span className="card-date">{card.kind === "ship" ? "" : card.date ?? ""}</span>
        {junction && <span className="jsq" title={`Shared with ${card.sharedWith.length} builds`} />}
        <span className={ledClass(card.tone)} />
      </p>
      <p className="card-title">
        <span className={isLog ? "logline" : "name"}>{card.kind === "ship" ? shipTitle(card) : card.title}</span>
      </p>
      {card.meta.length > 0 && (
        <p className="card-meta">
          {card.meta.slice(0, 2).map((item) => (
            <span key={item}>{item}</span>
          ))}
        </p>
      )}
    </div>
  )
}

function shipTitle(card: TraceCard): string {
  return shortName(card.title) || "Build"
}

function Inspector({
  card,
  refName,
  trace,
  rows,
  cardsByKey,
  refs,
  onSelect,
  onClose,
  onOpen,
  onBuild,
}: {
  card: TraceCard
  refName: string
  trace: Trace
  rows: SystemRows
  cardsByKey: Map<string, TraceCard>
  refs: Map<string, string>
  onSelect: (key: string) => void
  onClose: () => void
  onOpen: (pageId: string) => void
  onBuild: (id: string) => void
}) {
  const fedBy = trace.edges.filter((edge) => edge.to === card.key).map((edge) => cardsByKey.get(edge.from)).filter(isCard)
  const feeds = trace.edges.filter((edge) => edge.from === card.key).map((edge) => cardsByKey.get(edge.to)).filter(isCard)
  const shared = card.sharedWith.map((id) => rows.builds.find((row) => row.id === id)).filter((row): row is BuildRow => Boolean(row))
  const build = card.kind === "ship" ? trace.build : null
  return (
    <aside className="inspector" aria-label="Selected block">
      <p className="insp-kicker">
        <span className="ref">{refName}</span> {KIND_LABEL[card.kind]}
        {card.agent && <span className="muted"> · {agentLabel(card.agent)}</span>}
        <button type="button" className="insp-close" onClick={onClose} aria-label="Clear selection">
          Clear
        </button>
      </p>
      <h3 className={card.kind === "log" ? "insp-title logline" : "insp-title"}>
        {card.kind === "ship" ? trace.build.title : card.title}
      </h3>
      <dl className="insp-props">
        {card.date && !build && (
          <>
            <dt>Date</dt>
            <dd>{card.date}</dd>
          </>
        )}
        {!build && card.meta.length > 0 && (
          <>
            <dt>Details</dt>
            <dd>{card.meta.join(" · ")}</dd>
          </>
        )}
        {card.logsTotal > 0 && (
          <>
            <dt>Logs</dt>
            <dd>
              {card.logsHere} here · {card.logsTotal} system-wide
            </dd>
          </>
        )}
        {build && (
          <>
            <dt>Stage</dt>
            <dd>{build.stage ?? "No stage"}</dd>
            {build.releaseTarget && (
              <>
                <dt>Target</dt>
                <dd>{build.releaseTarget}</dd>
              </>
            )}
            {build.nextMilestone && (
              <>
                <dt>Next</dt>
                <dd>{build.nextMilestone}</dd>
              </>
            )}
          </>
        )}
      </dl>

      {fedBy.length > 0 && <PinList label="In" cards={fedBy} refs={refs} onSelect={onSelect} />}
      {feeds.length > 0 && <PinList label="Out" cards={feeds} refs={refs} onSelect={onSelect} />}

      {shared.length > 0 && (
        <div className="insp-group">
          <p className="insp-label">Shared with</p>
          <ul>
            {shared.map((row) => (
              <li key={row.id}>
                <button type="button" className="link" onClick={() => onBuild(row.id)}>
                  {shortName(row.title)}
                </button>
                <span className="muted"> · {row.stage ?? "No stage"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="insp-actions">
        <button type="button" className="btn" onClick={() => onOpen(card.kind === "ship" ? trace.build.id : card.rowId)}>
          Open in Notion
        </button>
        {build?.repoUrl && (
          <a className="link" href={build.repoUrl} target="_blank" rel="noreferrer">
            Repo · {host(build.repoUrl)}
          </a>
        )}
        {build?.liveUrl && (
          <a className="link" href={build.liveUrl} target="_blank" rel="noreferrer">
            Live · {host(build.liveUrl)}
          </a>
        )}
      </div>
    </aside>
  )
}

function isCard(card: TraceCard | undefined): card is TraceCard {
  return Boolean(card)
}

function PinList({
  label,
  cards,
  refs,
  onSelect,
}: {
  label: string
  cards: TraceCard[]
  refs: Map<string, string>
  onSelect: (key: string) => void
}) {
  return (
    <div className="insp-group">
      <p className="insp-label">{label}</p>
      <ul>
        {cards.map((item) => (
          <li key={item.key}>
            <button type="button" className="insp-pin" onClick={() => onSelect(item.key)}>
              <span className="ref">{refs.get(item.key)}</span>
              <span className="insp-pin-title">{item.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TitleBlock({ name, cards }: { name: string; cards: number }) {
  const rev = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  return (
    <div className="title-block" aria-hidden="true">
      <span className="tb-name">
        Build trace<span className="stop">.</span> {name}
      </span>
      <span>Sheet 2 of 2</span>
      <span>{cards} blocks</span>
      <span>Rev {rev}</span>
    </div>
  )
}

function host(url: string): string {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname.split("/").filter(Boolean).slice(0, 2).join("/")
    return parsed.hostname.replace(/^www\./, "") + (parsed.hostname === "github.com" && path ? `/${path}` : "")
  } catch {
    return url
  }
}

function JunctionMap({
  trace,
  edges,
  containerRef,
  onBuild,
  lit,
  setHover,
  select,
  selected,
  focus,
  refs,
}: {
  trace: Trace
  edges: WireSpec[]
  containerRef: RefObject<HTMLDivElement | null>
  onBuild: (id: string) => void
} & CardHandlers) {
  const [all, setAll] = useState(false)
  const junctions = all ? trace.junctions : trace.junctions.slice(0, 10)
  const shownKeys = new Set(junctions.map((card) => card.key))
  const builds = trace.shared.filter((entry) => entry.via.some((via) => shownKeys.has(via.key)))
  return (
    <section className="jmap-wrap">
      <p className="col-label">
        <span className="col-index">05</span> Junctions
      </p>
      <p className="col-note">
        What {shortName(trace.build.title)} shares with other builds. Click a build to trace it.
      </p>
      {trace.junctions.length === 0 ? (
        <p className="empty">Nothing shared with other builds yet. This build's context and skills are its own.</p>
      ) : (
        <div className={`jmap${lit ? " has-lit" : ""}`} ref={containerRef}>
          <Wires edges={edges} version={`${trace.build.id}|${all}`} />
          <div className="jcol">
            {junctions.map((card) => {
              return (
                <div
                  key={card.key}
                  className={`card jitem${cardState(card.key, { lit, focus, selected })}`}
                  data-key={card.key}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === card.key}
                  onMouseEnter={() => setHover(card.key)}
                  onFocus={() => setHover(card.key)}
                  onClick={() => select(card.key)}
                  onKeyDown={(event) => event.key === "Enter" && select(card.key)}
                >
                  <p className="card-head">
                    <span className="ref">{refs.get(card.key)}</span>
                    <span className="card-date" />
                    <span className="jsq" />
                  </p>
                  <p className="card-title">
                    <span className="name">{card.title}</span>
                  </p>
                  <p className="card-meta">
                    <span>{card.logsHere} logs here</span>
                    <span>{card.sharedWith.length} builds</span>
                  </p>
                </div>
              )
            })}
            {trace.junctions.length > 10 && (
              <button type="button" className="more" onClick={() => setAll(!all)}>
                {all ? "Show fewer" : `+${trace.junctions.length - 10} more`}
              </button>
            )}
          </div>
          <div className="jcol jcol-builds">
            {builds.map((entry) => {
              const key = `build:${entry.build.id}`
              const state = !lit ? "" : lit.has(key) ? " is-lit" : " is-dim"
              return (
                <button
                  key={key}
                  type="button"
                  className={`jbuild${state}`}
                  data-key={key}
                  onMouseEnter={() => setHover(key)}
                  onFocus={() => setHover(key)}
                  onClick={() => onBuild(entry.build.id)}
                  title="Trace this build"
                >
                  <span className="jbuild-name">
                    <StageMeter stage={entry.build.stage} />
                    {shortName(entry.build.title)}
                  </span>
                  <span className="muted">
                    via {entry.via.length} {entry.via.length === 1 ? "junction" : "junctions"}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

function Legend() {
  return (
    <footer className="legend" aria-label="Legend">
      <span>
        <i className="lg-wire lg-informs" /> Document fed a log
      </span>
      <span>
        <i className="lg-wire lg-uses" /> Log used a skill
      </span>
      <span>
        <i className="lg-wire lg-corrects" /> Lesson corrects a skill
      </span>
      <span>
        <i className="lg-wire lg-verifies" /> Verified roadmap item
      </span>
      <span>
        <span className="jsq" /> Shared with other builds
      </span>
      <span>
        <span className="led led-fault" /> Blocked or needs review
      </span>
      <span className="muted">Click a block to inspect it. Esc clears.</span>
    </footer>
  )
}
