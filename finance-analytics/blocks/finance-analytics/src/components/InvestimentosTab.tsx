import { Fragment, useCallback, useMemo, useState } from "react"
import {
  asOf,
  CLASSE_SLOT,
  classeByMonth,
  groupByClasse,
  investidoNoPeriodo,
  investPaceAlert,
  lastMonthKeys,
  monthKeyOf,
  portfolioTotals,
  positions,
  previousRange,
  slotOf,
  staleDays,
  type Alert,
  type Position,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole, formatPercent, sum } from "../format"
import type { DateRange } from "../types"
import { useAvaliacoes, useInvestimentos, useMesesObjetivos } from "../useExtras"
import { GoalField } from "./GoalField"
import {
  AlertStrip,
  dateShort,
  Delta,
  Kpi,
  Legend,
  LoadState,
  SectionHead,
  signedEuro,
  StackedMonthBars,
  Swatch,
  toneOf,
} from "./tabParts"

type Props = {
  range: DateRange
  monthKeys: string[]
  today: string
  periodLabel: string
  prevLabel: string
}

const CLASS_ORDER = ["ETF", "Ação", "PPR", "Cripto", "Fundo", "Obrigação", "Outro"]
const STALE_DAYS = 40

function monthsBefore(key: string, n: number): string {
  return lastMonthKeys(key, n + 1)[0]
}

function prevDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

export function InvestimentosTab({ range, monthKeys, today, periodLabel, prevLabel }: Props) {
  const future = range.start > today
  const prev = useMemo(() => previousRange(range), [range])
  const cut = asOf(range, today)
  const refDay = prevDay(cut)
  const endKey = monthKeyOf(refDay)
  // Enough history for the 12-month chart and the previous period's carry-forward.
  const sinceKey = [monthsBefore(endKey, 14), monthsBefore(prev.start.slice(0, 7), 3)].sort()[0]
  const invs = useInvestimentos()
  const avals = useAvaliacoes(`${sinceKey}-01`)
  const meses = useMesesObjetivos()
  const [classe, setClasse] = useState<string>("Todas")
  const [query, setQuery] = useState("")
  const [showWatch, setShowWatch] = useState(false)

  const posNow = useMemo(() => positions(invs.rows, avals.rows, cut), [invs.rows, avals.rows, cut])
  const posPrev = useMemo(
    () => positions(invs.rows, avals.rows, prev.endExclusive),
    [invs.rows, avals.rows, prev.endExclusive],
  )
  const totals = useMemo(() => portfolioTotals(posNow), [posNow])
  const prevValor = useMemo(() => portfolioTotals(posPrev).valor, [posPrev])

  const invested = useCallback(
    (start: string, end: string) => investidoNoPeriodo(invs.rows, avals.rows, start, end),
    [invs.rows, avals.rows],
  )
  const vendasIn = useCallback(
    (start: string, end: string) => {
      let vendas = 0
      for (const a of avals.rows) {
        if (a.date < start || a.date >= end) continue
        if (a.tipo === "Venda") vendas += a.valor
      }
      return vendas
    },
    [avals.rows],
  )
  const now = invested(range.start, cut)
  const before = invested(prev.start, prev.endExclusive)
  const vendasNow = vendasIn(range.start, cut)
  const hasPrev = !future && prevValor > 0
  // Market result: change in value not explained by money put in or taken out.
  const rendimento = hasPrev ? totals.valor - prevValor - now.total + vendasNow : null

  const objetivoByKey = useMemo(() => new Map(meses.rows.map((m) => [m.key, m])), [meses.rows])
  const objetivo = sum(monthKeys.map((k) => objetivoByKey.get(k)?.objetivo ?? 0))
  const single = monthKeys.length === 1 ? (objetivoByKey.get(monthKeys[0]) ?? null) : null

  const onObjetivoCommit = useCallback(
    async (next: number | null) => {
      if (!single) return "Sem linha deste mês na base Meses"
      const prevVal = single.objetivo
      meses.setLocal(single.key, next)
      const res = await single.page.updateByKey({
        properties: { objetivoInvestimento: { type: "number", number: next } },
      })
      if (res.status === "error") {
        meses.setLocal(single.key, prevVal)
        return res.error.code === "permission_denied"
          ? "Sem permissão para editar"
          : res.error.message || "Erro ao gravar"
      }
      return null
    },
    [single, meses],
  )

  const alerts = useMemo(() => {
    const out: Alert[] = []
    const todayKey = today.slice(0, 7)
    if (monthKeys.includes(todayKey)) {
      const inv = invested(`${todayKey}-01`, cut).total
      const obj = objetivoByKey.get(todayKey)?.objetivo ?? null
      if (investPaceAlert(inv, obj, today, todayKey)) {
        out.push({
          tone: "bad",
          text: `Investimento do mês abaixo do ritmo: ${formatEuroWhole(inv)} de ${formatEuroWhole(obj ?? 0)}.`,
        })
      }
    }
    const stale = posNow.filter(
      (p) => p.emCarteira && p.valorDate != null && staleDays(p.valorDate, refDay) > STALE_DAYS,
    )
    if (stale.length) {
      const names = stale.slice(0, 3).map((p) => p.nome).join(", ")
      out.push({
        tone: "note",
        text: `${stale.length === 1 ? "Avaliação" : `${stale.length} avaliações`} com mais de ${STALE_DAYS} dias: ${names}${stale.length > 3 ? "…" : ""}.`,
      })
    }
    return out
  }, [monthKeys, today, invested, cut, objetivoByKey, posNow, refDay])

  const chartKeys = useMemo(() => {
    let last = ""
    for (const a of avals.rows) if (monthKeyOf(a.date) > last && monthKeyOf(a.date) <= endKey) last = monthKeyOf(a.date)
    return lastMonthKeys(last || endKey, 12)
  }, [avals.rows, endKey])
  const stacks = useMemo(() => {
    const per = classeByMonth(invs.rows, avals.rows, chartKeys)
    const firstIdx = per.findIndex((m) => m.size > 0)
    return chartKeys
      .map((key, i) => ({
        key,
        parts: CLASS_ORDER.map((c) => ({ name: c, slot: slotOf(CLASSE_SLOT, c), value: per[i].get(c) ?? 0 })),
      }))
      .slice(Math.max(0, firstIdx))
  }, [invs.rows, avals.rows, chartKeys])
  const legend = CLASS_ORDER.filter((c) =>
    stacks.some((s) => s.parts.some((p) => p.name === c && p.value > 0)),
  ).map((c) => ({ name: c, slot: slotOf(CLASSE_SLOT, c) }))

  const groups = useMemo(() => groupByClasse(posNow), [posNow])
  const classes = groups.map((g) => g.classe)
  const fold = (t: string) => t.toLocaleLowerCase("pt-PT").normalize("NFD").replace(/\p{M}/gu, "")
  const q = fold(query.trim())
  const shown = groups
    .filter((g) => classe === "Todas" || g.classe === classe)
    .map((g) => ({ ...g, items: q ? g.items.filter((p) => fold(p.nome).includes(q)) : g.items }))
    .filter((g) => g.items.length)
  const watch = posNow.filter((p) => !p.emCarteira)

  const status =
    invs.status === "error" || avals.status === "error"
      ? "error"
      : invs.status === "loading" || avals.status === "loading"
        ? "loading"
        : "ready"
  const progress = !future && objetivo > 0 ? now.total / objetivo : Number.NaN

  const row = (p: Position) => {
    const stale = p.valorDate != null && staleDays(p.valorDate, refDay) > STALE_DAYS
    return (
      <tr key={p.id}>
        <td>
          <span className="xname">
            <Swatch slot={slotOf(CLASSE_SLOT, p.classe)} />
            {p.nome}
          </span>
          {stale ? <span className="xsub bad-text">avaliado a {dateShort(p.valorDate)}</span> : null}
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
    )
  }

  return (
    <div className="resumo tab-view">
      <LoadState status={status} empty={!invs.rows.length} what="investimentos" />
      {status === "ready" && invs.rows.length ? (
        <>
          <AlertStrip alerts={alerts} />
          {future ? (
            <p className="tab-state muted">Período futuro: valores de hoje ({dateShort(today)}).</p>
          ) : null}

          <div className="tile-grid kpi-grid">
            <Kpi
              label="Valor da carteira"
              value={formatEuro(totals.valor)}
              meta={
                future ? null : (
                  <Delta value={hasPrev ? totals.valor - prevValor : null} vs={prevLabel} fmt={formatEuroWhole} />
                )
              }
            />
            <Kpi
              label={`Rendimento · ${periodLabel}`}
              value={future || rendimento == null ? "—" : signedEuro(rendimento, formatEuro)}
              tone={future ? null : toneOf(rendimento)}
              meta={
                future
                  ? null
                  : rendimento != null
                    ? `${formatPercent(rendimento / prevValor)} sem contar compras`
                    : `sem avaliações antes de ${periodLabel}`
              }
            />
            <Kpi
              label={`Investido · ${periodLabel}`}
              value={future ? "—" : formatEuro(now.total)}
              tone={!future && objetivo > 0 && now.total >= objetivo ? "good" : null}
              meta={
                future ? null : (
                  <>
                    <span>
                      {now.novasCount > 0
                        ? `${now.novasCount} posições novas + ${formatEuroWhole(now.compras)} em compras`
                        : `${formatEuroWhole(now.compras)} em compras`}
                    </span>
                    <Delta value={now.total - before.total} vs={prevLabel} fmt={formatEuroWhole} />
                  </>
                )
              }
            />
          </div>

          <section className="bsec">
            <SectionHead
              index="01"
              title="Plano"
              note={
                future
                  ? "Valores de hoje face ao objetivo de investimento."
                  : "Compras registadas e posições novas, face ao objetivo de investimento."
              }
            />
            <div className="plan-row">
              <div className="plan-bar">
                <div className="budget-track">
                  <div
                    className={`budget-fill${progress >= 1 ? " is-good" : ""}`}
                    style={{ width: `${Number.isFinite(progress) ? Math.min(1, progress) * 100 : 0}%` }}
                  />
                </div>
                <p className="plan-legend mono">
                  <span>
                    {future ? "—" : formatEuroWhole(now.total)} de {objetivo > 0 ? formatEuroWhole(objetivo) : "—"}
                  </span>
                  <span className={progress >= 1 ? "good-text" : "muted"}>
                    {future
                      ? "período futuro"
                      : objetivo > 0
                        ? progress >= 1
                          ? "objetivo cumprido"
                          : `faltam ${formatEuroWhole(objetivo - now.total)}`
                        : "sem objetivo"}
                  </span>
                </p>
              </div>
              {monthKeys.length === 1 ? (
                <div className="plan-edit">
                  <GoalField
                    label="Objetivo de investimento"
                    displayLabel="Objetivo"
                    value={single?.objetivo ?? null}
                    disabled={!single}
                    onCommit={onObjetivoCommit}
                  />
                </div>
              ) : null}
            </div>
          </section>

          <section className="bsec">
            <SectionHead index="02" title="Evolução" note="Valor da carteira no fim de cada mês, por classe." />
            <Legend items={legend} />
            <StackedMonthBars stacks={stacks} label="Valor da carteira por mês e classe" />
          </section>

          <section className="bsec">
            <SectionHead index="03" title="Carteira" note={`Posições a ${dateShort(refDay)}.`} />
            <div className="cart-tools">
              <div className="seg-switch cart-filter" role="radiogroup" aria-label="Classe">
                {["Todas", ...classes].map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={classe === c}
                    className={classe === c ? "seg-opt active" : "seg-opt"}
                    onClick={() => setClasse(c)}
                  >
                    {c !== "Todas" ? <Swatch slot={slotOf(CLASSE_SLOT, c)} /> : null}
                    {c}
                    <span className="kind-count">
                      {c === "Todas" ? totals.count : groups.find((g) => g.classe === c)?.items.length}
                    </span>
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="cart-search"
                placeholder="Procurar ativo"
                aria-label="Procurar ativo"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {shown.length ? (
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
                    {shown.map((g) => (
                      <Fragment key={g.classe}>
                        {classe === "Todas" && !q ? (
                          <tr className="xgroup">
                            <th scope="rowgroup">
                              <Swatch slot={slotOf(CLASSE_SLOT, g.classe)} />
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
                        ) : null}
                        {g.items.map(row)}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="tab-state muted">Nenhum ativo corresponde à pesquisa.</p>
            )}
            {watch.length ? (
              <div className="watch-line">
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setShowWatch((v) => !v)}
                  aria-expanded={showWatch}
                >
                  {showWatch ? "Esconder watchlist" : `Watchlist · ${watch.length} ativos fora da carteira`}
                </button>
                {showWatch ? (
                  <ul className="chip-list">
                    {watch.map((p) => (
                      <li key={p.id}>
                        {p.nome} <span className="muted">· {p.classe}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>
          {avals.hasMore ? (
            <p className="tab-state muted">Há mais avaliações do que as lidas. Os valores podem estar incompletos.</p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
