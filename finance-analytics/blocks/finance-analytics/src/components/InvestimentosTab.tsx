import { Fragment, useMemo, useState } from "react"
import {
  comprasByMonth,
  groupByClasse,
  lastMonthKeys,
  monthKeyOf,
  normId,
  portfolioByMonth,
  portfolioTotals,
  positions,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole, formatPercent } from "../format"
import { useAvaliacoes, useContas, useInvestimentos } from "../useExtras"
import {
  dateShort,
  Kpi,
  LoadState,
  MonthBars,
  monthShort,
  SectionHead,
  signedEuro,
  toneOf,
} from "./tabParts"

type Props = { todayKey: string }

export function InvestimentosTab({ todayKey }: Props) {
  // Avaliações are monthly; 24 months back covers the carry-forward of the oldest bar.
  const since = `${lastMonthKeys(todayKey, 24)[0]}-01`
  const invs = useInvestimentos()
  const avals = useAvaliacoes(since)
  const contas = useContas()
  const [showWatch, setShowWatch] = useState(false)

  const lastKey = useMemo(() => {
    let k = ""
    for (const a of avals.rows) if (monthKeyOf(a.date) > k) k = monthKeyOf(a.date)
    return k && k < todayKey ? k : todayKey
  }, [avals.rows, todayKey])
  const keys = useMemo(() => lastMonthKeys(lastKey, 12), [lastKey])
  const pos = useMemo(() => positions(invs.rows, avals.rows), [invs.rows, avals.rows])
  const totals = useMemo(() => portfolioTotals(pos), [pos])
  const groups = useMemo(() => groupByClasse(pos), [pos])
  const watch = useMemo(() => pos.filter((p) => !p.emCarteira), [pos])
  const evol = useMemo(() => portfolioByMonth(avals.rows, keys), [avals.rows, keys])
  const compras = useMemo(() => comprasByMonth(avals.rows), [avals.rows])
  const contaNome = useMemo(
    () => new Map(contas.rows.map((c) => [normId(c.id), c.nome])),
    [contas.rows],
  )
  const byConta = useMemo(() => {
    const latest = new Map<string, number>()
    const seen = new Map<string, string>()
    for (const a of avals.rows) {
      const inv = normId(a.investimentoId)
      if (!inv) continue
      if ((seen.get(inv) ?? "") <= a.date) seen.set(inv, a.date)
    }
    for (const a of avals.rows) {
      const inv = normId(a.investimentoId)
      if (!inv || seen.get(inv) !== a.date || a.tipo === "Venda") continue
      const c = normId(a.contaId)
      latest.set(c, (latest.get(c) ?? 0) + a.valor)
    }
    return [...latest.entries()]
      .map(([id, v]) => ({ nome: contaNome.get(id) ?? "Sem conta", valor: v }))
      .sort((a, b) => b.valor - a.valor)
  }, [avals.rows, contaNome])

  const status =
    invs.status === "error" || avals.status === "error"
      ? "error"
      : invs.status === "loading" || avals.status === "loading"
        ? "loading"
        : "ready"
  const comprasMes = compras.get(todayKey) ?? 0
  const firstNonZero = evol.findIndex((v) => v > 0)
  const evolKeys = firstNonZero > 0 ? keys.slice(firstNonZero) : keys
  const evolVals = firstNonZero > 0 ? evol.slice(firstNonZero) : evol
  const prev = evolVals.length > 1 ? evolVals[evolVals.length - 2] : null
  const delta = prev != null ? evolVals[evolVals.length - 1] - prev : null

  return (
    <div className="resumo tab-view">
      <LoadState status={status} empty={!invs.rows.length} what="investimentos" />
      {status === "ready" && invs.rows.length ? (
        <>
          <div className="tile-grid kpi-grid">
            <Kpi
              label="Valor atual"
              value={formatEuro(totals.valor)}
              meta={
                delta != null ? (
                  <span className={toneOf(delta) ? `${toneOf(delta)}-text` : undefined}>
                    {signedEuro(delta, formatEuroWhole)} vs {monthShort(evolKeys[evolKeys.length - 2], true)}
                  </span>
                ) : (
                  `${totals.count} ativos em carteira`
                )
              }
            />
            <Kpi label="Investido" value={formatEuro(totals.investido)} meta={`${totals.count} ativos em carteira`} />
            <Kpi
              label="Crescimento"
              value={signedEuro(totals.ganho, formatEuro)}
              tone={toneOf(totals.ganho)}
              meta={<span className={toneOf(totals.ganho) ? `${toneOf(totals.ganho)}-text` : undefined}>{formatPercent(totals.ganhoPct)}</span>}
            />
            <Kpi
              label="Compras este mês"
              value={formatEuro(comprasMes)}
              meta="registos do tipo Compra"
            />
          </div>

          <section className="bsec">
            <SectionHead index="01" title="Evolução" note="Valor da carteira no fim de cada mês." />
            <MonthBars keys={evolKeys} values={evolVals} label="Valor da carteira por mês" />
          </section>

          <section className="bsec">
            <SectionHead index="02" title="Carteira" note="Por classe, do maior para o menor." />
            <div className="xtable-wrap">
              <table className="xtable">
                <thead>
                  <tr>
                    <th>Ativo</th>
                    <th className="num">Investido</th>
                    <th className="num">Valor</th>
                    <th className="num">Crescimento</th>
                    <th className="num hide-sm">Peso</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <Fragment key={g.classe}>
                      <tr className="xgroup">
                        <th scope="rowgroup">
                          {g.classe} <span className="muted">· {g.items.length}</span>
                        </th>
                        <td />
                        <td className="num mono">{formatEuroWhole(g.valor)}</td>
                        <td className={`num mono ${toneOf(g.ganho) ? `${toneOf(g.ganho)}-text` : ""}`}>
                          {signedEuro(g.ganho, formatEuroWhole)}
                        </td>
                        <td className="num mono hide-sm">
                          {formatPercent(totals.valor > 0 ? g.valor / totals.valor : Number.NaN)}
                        </td>
                      </tr>
                      {g.items.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <span className="xname">{p.nome}</span>
                            {p.valorDate ? <span className="xsub">avaliado a {dateShort(p.valorDate)}</span> : null}
                          </td>
                          <td className="num mono">{p.compra != null ? formatEuro(p.compra) : "—"}</td>
                          <td className="num mono">{p.valor != null ? formatEuro(p.valor) : "—"}</td>
                          <td className={`num mono ${toneOf(p.ganho) ? `${toneOf(p.ganho)}-text` : ""}`}>
                            {p.ganho != null ? (
                              <>
                                {signedEuro(p.ganho, formatEuro)}
                                <span className="xsub">{formatPercent(p.ganhoPct ?? Number.NaN)}</span>
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="num mono hide-sm">
                            {formatPercent(totals.valor > 0 && p.valor != null ? p.valor / totals.valor : Number.NaN)}
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {byConta.length ? (
            <section className="bsec">
              <SectionHead index="03" title="Por conta" note="Onde está o dinheiro investido." />
              <ul className="xbars">
                {byConta.map((c) => (
                  <li key={c.nome}>
                    <span className="xbars-name">{c.nome}</span>
                    <span className="share-track" aria-hidden>
                      <span className="share-fill" style={{ width: `${(c.valor / byConta[0].valor) * 100}%` }} />
                    </span>
                    <span className="mono xbars-val">{formatEuroWhole(c.valor)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {watch.length ? (
            <section className="bsec">
              <SectionHead
                index={byConta.length ? "04" : "03"}
                title="Watchlist"
                note={`${watch.length} ativos fora da carteira.`}
                aside={
                  <button type="button" className="text-btn" onClick={() => setShowWatch((v) => !v)} aria-expanded={showWatch}>
                    {showWatch ? "Esconder" : "Mostrar"}
                  </button>
                }
              />
              {showWatch ? (
                <ul className="chip-list">
                  {watch.map((p) => (
                    <li key={p.id}>
                      {p.nome} <span className="muted">· {p.classe}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
          {avals.hasMore ? (
            <p className="tab-state muted">Há mais avaliações do que as lidas. Os valores podem estar incompletos.</p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
