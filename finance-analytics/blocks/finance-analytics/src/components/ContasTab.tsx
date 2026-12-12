import { useMemo } from "react"
import {
  lastMonthKeys,
  latestSnapshots,
  monthKeyOf,
  normId,
  patrimonioByMonth,
  RUBRICAS,
  rubricaTotals,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole, sum } from "../format"
import type { MoneyRow } from "../types"
import { useContas, useSaldos } from "../useExtras"
import { dateShort, LoadState, MonthBars, monthShort, SectionHead, ShareBar, signedEuro, toneOf } from "./tabParts"

type Props = { gastos: MoneyRow[]; todayKey: string; periodLabel: string }

const fold = (s: string) => s.toLocaleLowerCase("pt-PT").normalize("NFD").replace(/\p{M}/gu, "")

export function ContasTab({ gastos, todayKey, periodLabel }: Props) {
  const contas = useContas()
  const since = `${lastMonthKeys(todayKey, 24)[0]}-01`
  const saldos = useSaldos(since)
  // End the chart at the last month with a snapshot, so a month not yet
  // recorded does not show up as a flat copy of the previous one.
  const lastKey = useMemo(() => {
    let k = ""
    for (const s of saldos.rows) if (monthKeyOf(s.date) > k) k = monthKeyOf(s.date)
    return k && k < todayKey ? k : todayKey
  }, [saldos.rows, todayKey])
  const keys = useMemo(() => lastMonthKeys(lastKey, 12), [lastKey])

  const snaps = useMemo(() => latestSnapshots(saldos.rows), [saldos.rows])
  const byRubrica = useMemo(() => rubricaTotals(snaps), [snaps])
  const total = sum([...byRubrica.values()])
  const evol = useMemo(() => patrimonioByMonth(saldos.rows, keys), [saldos.rows, keys])
  const firstNonZero = evol.findIndex((v) => v !== 0)
  const evolKeys = firstNonZero > 0 ? keys.slice(firstNonZero) : keys
  const evolVals = firstNonZero > 0 ? evol.slice(firstNonZero) : evol
  const prev = evolVals.length > 1 ? evolVals[evolVals.length - 2] : null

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
        .map((c) => ({ conta: c, snap: snaps.get(normId(c.id)) ?? null, mov: movByConta.get(fold(c.nome)) ?? null }))
        .sort((a, b) => (b.snap?.total ?? -Infinity) - (a.snap?.total ?? -Infinity)),
    [contas.rows, snaps, movByConta],
  )
  const rubricas = [...RUBRICAS, ...[...byRubrica.keys()].filter((r) => !(RUBRICAS as readonly string[]).includes(r))]
    .filter((r) => byRubrica.has(r))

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
          <div className="spot-card patrimonio">
            <div className="spot-body">
              <div className="spot-main">
                <p className="spot-kicker mono">Património</p>
                <p className="spot-saldo mono">{formatEuro(total)}</p>
                {prev != null ? (
                  <p className="spot-meta-1 muted">
                    <span className={toneOf(evolVals[evolVals.length - 1] - prev) ? `${toneOf(evolVals[evolVals.length - 1] - prev)}-text` : undefined}>
                      {signedEuro(evolVals[evolVals.length - 1] - prev, formatEuroWhole)}
                    </span>{" "}
                    vs {monthShort(evolKeys[evolKeys.length - 2], true)}
                  </p>
                ) : null}
                <dl className="rubrica-list">
                  {rubricas.map((r) => {
                    const v = byRubrica.get(r) ?? 0
                    return (
                      <div key={r}>
                        <dt>{r}</dt>
                        <dd>
                          <ShareBar ratio={total > 0 ? v / total : 0} />
                          <span className="mono">{formatEuroWhole(v)}</span>
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
              <div className="spot-avail">
                <MonthBars keys={evolKeys} values={evolVals.map((v) => Math.max(0, v))} label="Património por mês" height={190} />
              </div>
            </div>
          </div>

          <section className="bsec">
            <SectionHead index="01" title="Contas ativas" note={`Último saldo registado e gastos em ${periodLabel}.`} />
            <div className="tile-grid conta-grid">
              {cards.map(({ conta, snap, mov }) => (
                <article key={conta.id} className="ledger-card conta-card">
                  <header className="conta-head">
                    <h3 className="ledger-title">{conta.nome}</h3>
                    <span className="muted conta-meta">
                      {[conta.tipo, conta.titular].filter(Boolean).join(" · ")}
                    </span>
                  </header>
                  <p className={`conta-total mono ${snap && snap.total < 0 ? "bad-text" : ""}`}>
                    {snap ? formatEuro(snap.total) : "—"}
                  </p>
                  {snap && snap.byRubrica.size > 1 ? (
                    <ul className="conta-rubricas">
                      {[...snap.byRubrica.entries()]
                        .sort((a, b) => b[1] - a[1])
                        .map(([r, v]) => (
                          <li key={r}>
                            <span>{r}</span>
                            <span className="mono">{formatEuroWhole(v)}</span>
                          </li>
                        ))}
                    </ul>
                  ) : null}
                  <footer className="conta-foot muted">
                    <span>{snap ? `saldo a ${dateShort(snap.date)}` : "sem saldo registado"}</span>
                    <span className="mono">
                      {mov ? `${mov.count} mov. · ${formatEuroWhole(mov.total)}` : "sem gastos"}
                    </span>
                  </footer>
                </article>
              ))}
            </div>
          </section>
          {saldos.hasMore ? (
            <p className="tab-state muted">Há mais saldos do que os lidos. Os valores podem estar incompletos.</p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
