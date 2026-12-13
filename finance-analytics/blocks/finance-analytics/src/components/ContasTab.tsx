import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react"
import {
  asOf,
  jurosByConta,
  jurosLiquidos,
  lastMonthKeys,
  latestSnapshots,
  monthKeyOf,
  normId,
  previousRange,
  RUBRICA_SLOT,
  RUBRICAS,
  rubricaByMonth,
  rubricaTotals,
  slotOf,
  sumMap,
  type Alert,
  type Conta,
  type ContaSnapshot,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole, formatPercent, sum } from "../format"
import type { DateRange, MoneyRow } from "../types"
import { useContas, useJuros, useSaldos } from "../useExtras"
import {
  AlertStrip,
  dateShort,
  Delta,
  Kpi,
  Legend,
  LoadState,
  MonthBars,
  SectionHead,
  signedEuro,
  StackedMonthBars,
  Swatch,
  toneOf,
} from "./tabParts"

type Props = {
  range: DateRange
  today: string
  periodLabel: string
  prevLabel: string
  gastos: MoneyRow[]
}

const POUPANCA = ["Poupança", "Férias"]
const fold = (s: string) => s.toLocaleLowerCase("pt-PT").normalize("NFD").replace(/\p{M}/gu, "")

function prevDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

function orderedRubricas(keys: Iterable<string>): string[] {
  const extra = [...keys].filter((r) => !(RUBRICAS as readonly string[]).includes(r))
  return [...RUBRICAS, ...extra]
}

function CompositionBar({ snap }: { snap: ContaSnapshot }) {
  const parts = orderedRubricas(snap.byRubrica.keys())
    .map((r) => ({ r, v: snap.byRubrica.get(r) ?? 0 }))
    .filter((p) => p.v > 0)
  const total = sum(parts.map((p) => p.v))
  if (!total) return <span className="comp-bar" aria-hidden />
  return (
    <span className="comp-bar" aria-hidden>
      {parts.map((p) => (
        <span key={p.r} className={`comp-seg id-${slotOf(RUBRICA_SLOT, p.r)}`} style={{ flexGrow: p.v / total }} />
      ))}
    </span>
  )
}

function ContaChevron({ open }: { open: boolean }) {
  return (
    <span className={`tile-chevron${open ? " open" : ""}`} aria-hidden>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.5 4.25 L6 7.75 L9.5 4.25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function ContaCard({
  conta,
  now,
  delta,
  mov,
  open,
  onToggle,
  onClose,
  periodLabel,
  snapsPrev,
  hideDeltas,
}: {
  conta: Conta
  now: ContaSnapshot | null
  delta: number | null
  mov: { total: number; count: number } | null
  open: boolean
  onToggle: () => void
  onClose: () => void
  periodLabel: string
  snapsPrev: Map<string, ContaSnapshot>
  hideDeltas: boolean
}) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      popRef.current?.focus()
    } else if (!open && wasOpen.current) {
      btnRef.current?.focus()
    }
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    const onDown = (e: globalThis.MouseEvent) => {
      const t = e.target as Node
      if (popRef.current?.contains(t) || btnRef.current?.contains(t)) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("mousedown", onDown)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("mousedown", onDown)
    }
  }, [open, onClose])

  const legend = now
    ? orderedRubricas(now.byRubrica.keys())
        .map((r) => ({ r, v: now.byRubrica.get(r) ?? 0 }))
        .filter((p) => p.v !== 0)
        .sort((a, b) => b.v - a.v)
        .slice(0, 2)
    : []

  const prevSnap = hideDeltas ? undefined : snapsPrev.get(normId(conta.id))
  const rows = now
    ? orderedRubricas(now.byRubrica.keys())
        .map((r) => {
          const v = now.byRubrica.get(r) ?? 0
          const prev = prevSnap?.byRubrica.get(r)
          const d = prevSnap ? v - (prev ?? 0) : null
          return { r, v, d }
        })
        .filter((p) => p.v !== 0)
    : []
  const showDelta = !hideDeltas && delta != null && Math.abs(delta) >= 0.5

  const stop = (e: MouseEvent | KeyboardEvent) => e.stopPropagation()

  return (
    <div className={`conta-card-slot${open ? " is-open" : ""}`}>
      <button
        ref={btnRef}
        type="button"
        className="ledger-card conta-card is-clickable"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onToggle}
      >
        <header className="conta-head">
          <div className="conta-name-row">
            <h3 className="ledger-title">{conta.nome}</h3>
            <ContaChevron open={open} />
          </div>
          <span className="muted conta-meta">{[conta.tipo, conta.titular].filter(Boolean).join(" · ")}</span>
        </header>
        <div className="conta-value">
          <p className={`conta-total mono ${now && now.total < 0 ? "bad-text" : ""}`}>
            {now ? formatEuro(now.total) : "—"}
          </p>
          {showDelta ? (
            <span className={`mono conta-delta ${toneOf(delta)}-text`}>{signedEuro(delta!, formatEuroWhole)}</span>
          ) : null}
        </div>
        {now ? <CompositionBar snap={now} /> : null}
        {legend.length ? (
          <p className="conta-legend">
            {legend.map((p) => (
              <span key={p.r} className="conta-legend-item">
                <Swatch slot={slotOf(RUBRICA_SLOT, p.r)} />
                {p.r} {formatEuroWhole(p.v)}
              </span>
            ))}
          </p>
        ) : null}
        <footer className="conta-foot muted">
          <span>{now ? `registo de ${dateShort(now.date)}` : "sem saldo registado"}</span>
          <span className="mono">{mov ? `${mov.count} mov. · ${formatEuroWhole(mov.total)}` : "sem gastos"}</span>
        </footer>
      </button>
      {open && now ? (
        <div
          ref={popRef}
          role="dialog"
          aria-label={`Divisão de ${conta.nome}`}
          className="conta-pop"
          tabIndex={-1}
          onClick={stop}
          onKeyDown={stop}
        >
          <button type="button" className="conta-pop-close" aria-label="Fechar" onClick={onClose}>
            ×
          </button>
          <p className="alert-kicker">Divisão a {dateShort(now.date)}</p>
          <table>
            <tbody>
              {rows.map(({ r, v, d }) => {
                const t = toneOf(d)
                return (
                  <tr key={r}>
                    <td>
                      <Swatch slot={slotOf(RUBRICA_SLOT, r)} />
                      {r}
                    </td>
                    <td className={v < 0 ? "bad-text" : undefined}>{formatEuro(v)}</td>
                    <td>{now.total ? formatPercent(v / now.total) : "—"}</td>
                    <td className={t ? `${t}-text` : "muted"}>
                      {!hideDeltas && d != null ? signedEuro(d, formatEuroWhole) : "—"}
                    </td>
                  </tr>
                )
              })}
              <tr className="total">
                <td>Total</td>
                <td className={now.total < 0 ? "bad-text" : undefined}>{formatEuro(now.total)}</td>
                <td>100%</td>
                <td className={!hideDeltas && delta != null ? `${toneOf(delta)}-text` : "muted"}>
                  {!hideDeltas && delta != null ? signedEuro(delta, formatEuroWhole) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="conta-pop-foot">
            {mov
              ? `${mov.count} gastos em ${periodLabel} · ${formatEuroWhole(mov.total)}`
              : `sem gastos em ${periodLabel}`}
          </p>
        </div>
      ) : null}
    </div>
  )
}

export function ContasTab({ range, today, periodLabel, prevLabel, gastos }: Props) {
  const future = range.start > today
  const prev = useMemo(() => previousRange(range), [range])
  const cut = asOf(range, today)
  const refDay = prevDay(cut)
  const endKey = monthKeyOf(refDay)
  const sinceKey = [lastMonthKeys(endKey, 15)[0], lastMonthKeys(prev.start.slice(0, 7), 4)[0]].sort()[0]
  const contas = useContas()
  const saldos = useSaldos(`${sinceKey}-01`)
  const juros = useJuros()
  const [openId, setOpenId] = useState<string | null>(null)

  const snapsNow = useMemo(() => latestSnapshots(saldos.rows, cut), [saldos.rows, cut])
  const snapsPrev = useMemo(() => latestSnapshots(saldos.rows, prev.endExclusive), [saldos.rows, prev.endExclusive])
  const rubNow = useMemo(() => rubricaTotals(snapsNow), [snapsNow])
  const rubPrev = useMemo(() => rubricaTotals(snapsPrev), [snapsPrev])
  const total = sumMap(rubNow)
  const totalPrev = !future && snapsPrev.size ? sumMap(rubPrev) : null
  const poup = sum(POUPANCA.map((r) => rubNow.get(r) ?? 0))
  const poupPrev = !future && snapsPrev.size ? sum(POUPANCA.map((r) => rubPrev.get(r) ?? 0)) : null

  const jurosIn = (start: string, end: string) =>
    juros.rows.filter((j) => j.date >= start && j.date < end)
  const jurosNow = future ? null : sum(jurosIn(range.start, cut).map(jurosLiquidos))
  const jurosPrev = future ? null : sum(jurosIn(prev.start, prev.endExclusive).map(jurosLiquidos))

  const contaNome = useMemo(() => new Map(contas.rows.map((c) => [normId(c.id), c.nome])), [contas.rows])

  const chartKeys = useMemo(() => {
    let last = ""
    for (const s of saldos.rows) {
      const k = monthKeyOf(s.date)
      if (k > last && k <= endKey) last = k
    }
    return lastMonthKeys(last || endKey, 12)
  }, [saldos.rows, endKey])
  const stacks = useMemo(() => {
    const per = rubricaByMonth(saldos.rows, chartKeys)
    const first = per.findIndex((m) => m.size > 0)
    return chartKeys
      .map((key, i) => ({
        key,
        parts: orderedRubricas(per[i].keys()).map((r) => ({ name: r, slot: slotOf(RUBRICA_SLOT, r), value: per[i].get(r) ?? 0 })),
      }))
      .slice(Math.max(0, first))
  }, [saldos.rows, chartKeys])
  const rubricas = orderedRubricas([...rubNow.keys(), ...rubPrev.keys()]).filter((r) => rubNow.has(r) || rubPrev.has(r))

  const movByConta = useMemo(() => {
    const m = new Map<string, { total: number; count: number }>()
    for (const g of gastos) {
      if (!g.conta) continue
      const k = fold(g.conta)
      const cur = m.get(k) ?? { total: 0, count: 0 }
      cur.total += g.valor
      cur.count++
      m.set(k, cur)
    }
    return m
  }, [gastos])

  const cards = useMemo(
    () =>
      contas.rows
        .filter((c) => c.ativa)
        .map((c) => {
          const now = snapsNow.get(normId(c.id)) ?? null
          const before = !future ? snapsPrev.get(normId(c.id)) ?? null : null
          const delta = now && before ? now.total - before.total : null
          const mov = movByConta.get(fold(c.nome)) ?? null
          return { conta: c, now, delta, mov }
        })
        .sort((a, b) => (b.now?.total ?? -Infinity) - (a.now?.total ?? -Infinity)),
    [contas.rows, snapsNow, snapsPrev, movByConta, future],
  )

  const alerts = useMemo(() => {
    const out: Alert[] = []
    for (const c of cards) {
      const saldo = c.now?.byRubrica.get("Saldo")
      if (c.now && (c.now.total < 0 || (saldo != null && saldo < 0))) {
        out.push({
          tone: "bad",
          text: `${c.conta.nome} com saldo negativo: ${formatEuro(saldo != null && saldo < 0 ? saldo : c.now.total)} a ${dateShort(c.now.date)}.`,
        })
      }
    }
    return out
  }, [cards])

  const jurosMonthly = useMemo(() => {
    const keys = lastMonthKeys(endKey, 12)
    const m = new Map<string, number>()
    for (const j of juros.rows) m.set(monthKeyOf(j.date), (m.get(monthKeyOf(j.date)) ?? 0) + jurosLiquidos(j))
    const vals = keys.map((k) => m.get(k) ?? 0)
    const first = vals.findIndex((v) => v > 0)
    return first > 0 ? { keys: keys.slice(first), vals: vals.slice(first) } : { keys, vals }
  }, [juros.rows, endKey])
  const porConta = useMemo(() => {
    const inPeriod = jurosByConta(jurosIn(range.start, cut))
    const all = jurosByConta(juros.rows)
    return all.map((c) => ({ ...c, periodo: inPeriod.find((p) => p.contaId === c.contaId)?.liquido ?? 0 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [juros.rows, range.start, cut])
  const yieldEst = poup > 0 ? sum(jurosMonthly.vals.slice(-12)) / poup : Number.NaN

  const status =
    contas.status === "error" || saldos.status === "error"
      ? "error"
      : contas.status === "loading" || saldos.status === "loading"
        ? "loading"
        : "ready"

  return (
    <div className="resumo tab-view">
      <LoadState status={status} empty={!contas.rows.length} what="contas" />
      {status === "ready" && contas.rows.length ? (
        <>
          <AlertStrip alerts={alerts} />
          {future ? (
            <p className="tab-state muted">Período futuro: valores de hoje ({dateShort(today)}).</p>
          ) : null}

          <div className="tile-grid kpi-grid">
            <Kpi
              label="Património"
              value={formatEuro(total)}
              meta={
                future ? null : (
                  <Delta value={totalPrev != null ? total - totalPrev : null} vs={prevLabel} fmt={formatEuroWhole} />
                )
              }
            />
            <Kpi
              label="Poupança e férias"
              value={formatEuro(poup)}
              meta={
                future ? null : (
                  <Delta value={poupPrev != null ? poup - poupPrev : null} vs={prevLabel} fmt={formatEuroWhole} />
                )
              }
            />
            <Kpi
              label={`Juros · ${periodLabel}`}
              value={jurosNow == null ? "—" : formatEuro(jurosNow)}
              tone={jurosNow != null && jurosNow > 0 ? "good" : null}
              meta={
                future || juros.status !== "ready" || jurosNow == null || jurosPrev == null ? null : (
                  <Delta value={jurosNow - jurosPrev} vs={prevLabel} fmt={formatEuroWhole} />
                )
              }
            />
          </div>

          <section className="bsec">
            <SectionHead index="01" title="Património" note={`Por rubrica, a ${dateShort(refDay)}.`} />
            <div className="patri-grid">
              <div>
                <Legend items={rubricas.map((r) => ({ name: r, slot: slotOf(RUBRICA_SLOT, r) }))} />
                <StackedMonthBars stacks={stacks} label="Património por mês e rubrica" />
              </div>
              <dl className="rubrica-list">
                {rubricas.map((r) => {
                  const v = rubNow.get(r) ?? 0
                  const d = !future && snapsPrev.size ? v - (rubPrev.get(r) ?? 0) : null
                  const t = toneOf(d)
                  return (
                    <div key={r}>
                      <dt>
                        <Swatch slot={slotOf(RUBRICA_SLOT, r)} />
                        {r}
                      </dt>
                      <dd>
                        <span className="mono">{formatEuroWhole(v)}</span>
                        <span className={`mono rub-delta ${t ? `${t}-text` : "muted"}`}>
                          {d != null ? signedEuro(d, formatEuroWhole) : "—"}
                        </span>
                      </dd>
                    </div>
                  )
                })}
                <div className="rubrica-total">
                  <dt>Total</dt>
                  <dd>
                    <span className="mono">{formatEuroWhole(total)}</span>
                    <span className="mono rub-delta muted">{future ? "valores de hoje" : `vs ${prevLabel}`}</span>
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="bsec contas-sec">
            {openId ? <div className="conta-scrim" onClick={() => setOpenId(null)} aria-hidden /> : null}
            <SectionHead
              index="02"
              title="Contas"
              note={
                future
                  ? `Saldo a ${dateShort(refDay)}, valores de hoje e gastos em ${periodLabel}.`
                  : `Saldo a ${dateShort(refDay)}, variação face a ${prevLabel} e gastos em ${periodLabel}.`
              }
            />
            <div className="tile-grid conta-grid">
              {cards.map(({ conta, now, delta, mov }) => (
                <ContaCard
                  key={conta.id}
                  conta={conta}
                  now={now}
                  delta={delta}
                  mov={mov}
                  open={openId === conta.id}
                  onToggle={() => setOpenId((cur) => (cur === conta.id ? null : conta.id))}
                  onClose={() => setOpenId(null)}
                  periodLabel={periodLabel}
                  snapsPrev={snapsPrev}
                  hideDeltas={future}
                />
              ))}
            </div>
          </section>

          <section className="bsec">
            <SectionHead
              index="03"
              title="Poupança e juros"
              note={
                Number.isFinite(yieldEst)
                  ? `Os últimos 12 meses de juros rendem ~${formatPercent(yieldEst)} ao ano sobre ${formatEuroWhole(poup)}.`
                  : "Juros líquidos recebidos por mês."
              }
            />
            <LoadState status={juros.status} empty={!juros.rows.length} what="juros" />
            {juros.status === "ready" && juros.rows.length ? (
              <>
                <MonthBars keys={jurosMonthly.keys} values={jurosMonthly.vals} label="Juros líquidos por mês" tone="good" height={150} />
                <div className="xtable-wrap">
                  <table className="xtable">
                    <thead>
                      <tr>
                        <th>Conta</th>
                        <th className="num">Taxa atual</th>
                        <th className="num">{periodLabel}</th>
                        <th className="num hide-sm">Impostos</th>
                        <th className="num">Desde o início</th>
                      </tr>
                    </thead>
                    <tbody>
                      {porConta.map((c) => (
                        <tr key={c.contaId}>
                          <td>
                            <span className="xname">{contaNome.get(c.contaId) ?? "Sem conta"}</span>
                          </td>
                          <td className="num mono">{c.taxa != null ? formatPercent(c.taxa) : "—"}</td>
                          <td className={`num mono ${!future && c.periodo > 0 ? "good-text" : "muted"}`}>
                            {future ? "—" : formatEuro(c.periodo)}
                          </td>
                          <td className="num mono hide-sm">{formatEuro(c.imposto)}</td>
                          <td className="num mono">{formatEuro(c.liquido)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </section>
          {saldos.hasMore ? (
            <p className="tab-state muted">Há mais saldos do que os lidos. Os valores podem estar incompletos.</p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
