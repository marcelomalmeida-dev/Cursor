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
  stageTone,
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
}

export function TraceView({ rows, buildId, onBuild, onOpen, loading, initialHover }: Props) {
  const [hover, setHover] = useState<string | null>(initialHover ?? null)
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

  const lit = useMemo(() => {
    if (!hover || !trace) return null
    const set = connected(hover, trace.edges)
    // A junction also lights the builds on the other side, and a build its junctions.
    for (const card of trace.junctions) {
      if (card.key === hover) for (const id of card.sharedWith) set.add(`build:${id}`)
      if (hover.startsWith("build:") && card.sharedWith.includes(hover.slice(6))) {
        set.add(card.key)
        for (const key of connected(card.key, trace.edges)) set.add(key)
      }
    }
    return set
  }, [hover, trace])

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

  const cardProps = {
    lit,
    hover,
    setHover,
    onOpen,
  }

  const flowEdges: WireSpec[] = trace.edges.map((edge) => wireOf(edge, lit))
  const jmapEdges: WireSpec[] = trace.junctions.flatMap((card) =>
    card.sharedWith.map((id) =>
      wireOf({ from: card.key, to: `build:${id}`, kind: "shared" }, lit),
    ),
  )
  const flowVersion = `${trace.build.id}|${[...expanded].join(",")}|${vaultWide}`

  return (
    <section className="trace" onMouseLeave={() => setHover(null)}>
      <BuildPicker rows={rows} value={trace.build.id} onChange={onBuild} />
      <TraceHead trace={trace} />

      {junctionBuild && (
        <label className="vault-toggle">
          <input type="checkbox" checked={vaultWide} onChange={(e) => setVaultWide(e.target.checked)} />
          Include Vault-wide logs (no build linked, System is Docs &amp; Vault)
        </label>
      )}

      <div className={`flow${lit ? " has-lit" : ""}`} ref={flowRef}>
        <Wires edges={flowEdges} version={flowVersion} />

        <Column index="01" label="Context" note="Documents that fed the work. Steel squares are shared with other builds.">
          <Cards
            group="context"
            cards={trace.context}
            empty="No documents linked yet"
            expanded={expanded}
            toggle={toggle}
            {...cardProps}
          />
        </Column>

        <Column index="02" label="Work" note="Logs, one lane per agent, newest first.">
          {trace.work.length === 0 && <p className="empty">No logs linked yet</p>}
          {trace.work.map((lane) => (
            <LaneBlock key={lane.agent} lane={lane} expanded={expanded} toggle={toggle} {...cardProps} />
          ))}
        </Column>

        <Column index="03" label="Junction" note="Shared skills the work ran through, and the lessons that correct them.">
          <p className="group-label">Skills</p>
          <Cards
            group="skills"
            cards={trace.skills}
            empty="No skills linked from these logs"
            expanded={expanded}
            toggle={toggle}
            {...cardProps}
          />
          <p className="group-label">Lessons</p>
          <Cards
            group="lessons"
            cards={trace.lessons}
            empty="No lessons on these skills"
            expanded={expanded}
            toggle={toggle}
            {...cardProps}
          />
        </Column>

        <Column index="04" label="Delivery" note="Where it stands and what was verified.">
          <ShipCard card={trace.ship} build={trace.build} {...cardProps} />
          {trace.phases.length === 0 && <p className="empty">No roadmap items yet</p>}
          {trace.phases.map((group) => (
            <div key={group.phase} className="phase">
              <p className="group-label">{group.phase}</p>
              <Cards
                group={`phase:${group.phase}`}
                cards={group.cards}
                empty=""
                expanded={expanded}
                toggle={toggle}
                {...cardProps}
              />
            </div>
          ))}
        </Column>
      </div>

      <JunctionMap
        trace={trace}
        edges={jmapEdges}
        containerRef={jmapRef}
        onBuild={onBuild}
        {...cardProps}
      />

      <Timeline trace={trace} lit={lit} setHover={setHover} />

      <Legend />
    </section>
  )
}

function wireOf(edge: TraceEdge, lit: Set<string> | null): WireSpec {
  const active = Boolean(lit && lit.has(edge.from) && lit.has(edge.to))
  return { from: edge.from, to: edge.to, kind: edge.kind, active, dim: Boolean(lit) && !active }
}

type CardHandlers = {
  lit: Set<string> | null
  hover: string | null
  setHover: (key: string | null) => void
  onOpen: (pageId: string) => void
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
        <Stat value={impact.logs} label="logs" />
        <Stat value={impact.agents} label="agents" />
        <Stat value={impact.skills} label="skills" />
        <Stat value={impact.lessons} label="lessons" />
        <Stat value={impact.junctions} label="junctions" tone={impact.junctions > 0 ? "cool" : undefined} />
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
  const { shown, hidden } = capCards(cards, expanded.has(group))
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
      {(hidden > 0 || expanded.has(group)) && cards.length > 8 && (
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

function Card({ card, lit, hover, setHover, onOpen }: { card: TraceCard } & CardHandlers) {
  const state = !lit ? "" : lit.has(card.key) ? (hover === card.key ? " is-focus" : " is-lit") : " is-dim"
  const isLog = card.kind === "log"
  const junction = card.sharedWith.length > 0
  return (
    <div
      className={`card card-${card.kind}${state}${junction ? " is-junction" : ""}`}
      data-key={card.key}
      role="button"
      tabIndex={0}
      onMouseEnter={() => setHover(card.key)}
      onFocus={() => setHover(card.key)}
      onClick={() => onOpen(card.rowId)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen(card.rowId)
        if (event.key === "Escape") setHover(null)
      }}
      title="Open in Notion"
    >
      <p className="card-title">
        <span className={ledClass(card.tone)} />
        <span className={isLog ? "logline" : "name"}>{card.title}</span>
      </p>
      <p className="card-meta">
        {card.date && <span>{card.date}</span>}
        {card.meta.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </p>
      {junction && (
        <p className="card-junction">
          <span className="jsq" />
          <span>
            Shared with {card.sharedWith.length} {card.sharedWith.length === 1 ? "build" : "builds"}
            {card.logsTotal > card.logsHere && <span className="muted"> · {card.logsTotal} logs in all</span>}
          </span>
        </p>
      )}
    </div>
  )
}

function ShipCard({ card, build, ...handlers }: { card: TraceCard; build: BuildRow } & CardHandlers) {
  const { lit, hover, setHover, onOpen } = handlers
  const state = !lit ? "" : lit.has(card.key) ? (hover === card.key ? " is-focus" : " is-lit") : " is-dim"
  return (
    <div
      className={`card card-ship${state}`}
      data-key={card.key}
      onMouseEnter={() => setHover(card.key)}
    >
      <p className="card-title">
        <span className={ledClass(stageTone(build.stage))} />
        <span className="name">{build.stage ?? "No stage"}</span>
      </p>
      <p className="card-meta">
        {build.releaseTarget && <span>Target {build.releaseTarget}</span>}
        <StageMeter stage={build.stage} />
      </p>
      <p className="ship-links">
        {build.repoUrl ? (
          <a href={build.repoUrl} target="_blank" rel="noreferrer">
            Repo · {host(build.repoUrl)}
          </a>
        ) : (
          <span className="muted">No repo</span>
        )}
        {build.liveUrl ? (
          <a href={build.liveUrl} target="_blank" rel="noreferrer">
            Live · {host(build.liveUrl)}
          </a>
        ) : (
          <span className="muted">Not live</span>
        )}
        <button type="button" className="link" onClick={() => onOpen(build.id)}>
          Open build in Notion
        </button>
      </p>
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
  onOpen,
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
        Where {shortName(trace.build.title)} meets the rest of the system: the documents and skills it shares, and the
        builds on the other side. Hover one to follow it.
      </p>
      {trace.junctions.length === 0 ? (
        <p className="empty">Nothing shared with other builds yet. This build's context and skills are its own.</p>
      ) : (
        <div className={`jmap${lit ? " has-lit" : ""}`} ref={containerRef}>
          <Wires edges={edges} version={`${trace.build.id}|${all}`} />
          <div className="jcol">
            {junctions.map((card) => {
              const state = !lit ? "" : lit.has(card.key) ? " is-lit" : " is-dim"
              return (
                <div
                  key={card.key}
                  className={`jitem${state}`}
                  data-key={card.key}
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() => setHover(card.key)}
                  onFocus={() => setHover(card.key)}
                  onClick={() => onOpen(card.rowId)}
                  onKeyDown={(event) => event.key === "Enter" && onOpen(card.rowId)}
                >
                  <p className="card-title">
                    <span className="jsq" />
                    <span className="name">{card.title}</span>
                  </p>
                  <p className="card-meta">
                    <span>{card.kind === "skill" ? "Skill" : card.meta[0]}</span>
                    <span>{card.logsHere} here</span>
                    <span>{card.logsTotal} system-wide</span>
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

function Timeline({
  trace,
  lit,
  setHover,
}: {
  trace: Trace
  lit: Set<string> | null
  setHover: (key: string | null) => void
}) {
  const points = trace.timeline
  if (points.length === 0) return null
  const first = Date.parse(`${points[0].date}T00:00:00Z`)
  const last = Date.parse(`${points[points.length - 1].date}T00:00:00Z`)
  const span = Math.max(last - first, 86_400_000)
  const rows = [...new Set(points.map((point) => point.agent))]
  const ticks = monthTicks(points[0].date, points[points.length - 1].date)
  const x = (date: string) => ((Date.parse(`${date}T00:00:00Z`) - first) / span) * 100
  return (
    <section className="timeline-wrap">
      <p className="col-label">
        <span className="col-index">06</span> Timeline
      </p>
      <div className={`timeline${lit ? " has-lit" : ""}`}>
        {rows.map((agent) => (
          <div key={agent} className="tl-row">
            <span className="tl-label">{agent === "Roadmap" ? "Roadmap" : agentLabel(agent)}</span>
            <span className="tl-track">
              {points
                .filter((point) => point.agent === agent)
                .map((point) => {
                  const state = !lit ? "" : lit.has(point.key) ? " is-lit" : " is-dim"
                  return (
                    <span
                      key={`${point.key}-${point.date}`}
                      className={`tl-dot tl-${point.kind}${state}`}
                      style={{ left: `${x(point.date)}%` }}
                      title={`${point.date} · ${point.kind}`}
                      onMouseEnter={() => setHover(point.key)}
                    />
                  )
                })}
            </span>
          </div>
        ))}
        <div className="tl-row tl-axis">
          <span className="tl-label" />
          <span className="tl-track">
            {ticks.map((tick) => (
              <span key={tick} className="tl-tick" style={{ left: `${x(tick)}%` }}>
                {tick.slice(0, 7)}
              </span>
            ))}
            <span className="tl-end tl-start">{points[0].date}</span>
            <span className="tl-end">{points[points.length - 1].date}</span>
          </span>
        </div>
      </div>
    </section>
  )
}

function monthTicks(start: string, end: string): string[] {
  const out: string[] = []
  const date = new Date(`${start.slice(0, 7)}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + 1)
  while (date.toISOString().slice(0, 10) < end) {
    out.push(date.toISOString().slice(0, 10))
    date.setUTCMonth(date.getUTCMonth() + 1)
  }
  return out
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
        <span className="jsq" /> Junction, shared with other builds
      </span>
      <span>
        <span className="led led-fault" /> Blocked or needs review
      </span>
    </footer>
  )
}
