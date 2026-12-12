import { useMemo } from "react"
import { comprasByMonth, lastMonthKeys, monthKeyOf } from "../extrasCalc"
import { formatEuro, formatEuroWhole, formatPercent, sum } from "../format"
import type { MoneyRow } from "../types"
import { useCategoryGoals } from "../useCategoryGoals"
import { useAvaliacoes, useMesesObjetivos } from "../useExtras"
import { Kpi, LoadState, MonthBars, monthShort, SectionHead, ShareBar } from "./tabParts"

type Props = {
  monthKeys: string[]
  gastos: MoneyRow[]
  entradas: MoneyRow[]
  periodLabel: string
}

export function ObjetivosTab({ monthKeys, gastos, entradas, periodLabel }: Props) {
  const lastKey = monthKeys[monthKeys.length - 1]
  // Always show at least six months of investment history for context.
  const chartKeys = useMemo(
    () => (monthKeys.length >= 6 ? monthKeys : lastMonthKeys(lastKey, 6)),
    [monthKeys, lastKey],
  )
  const since = `${chartKeys[0]}-01`
  const avals = useAvaliacoes(since)
  const meses = useMesesObjetivos()
  const goals = useCategoryGoals()

  const compras = useMemo(() => comprasByMonth(avals.rows), [avals.rows])
  const objetivoByKey = useMemo(() => new Map(meses.rows.map((m) => [m.key, m.objetivo])), [meses.rows])
  const invVals = chartKeys.map((k) => compras.get(k) ?? 0)
  const invGoals = chartKeys.map((k) => objetivoByKey.get(k) ?? null)

  const periodInvest = sum(monthKeys.map((k) => compras.get(k) ?? 0))
  const periodGoal = sum(monthKeys.map((k) => objetivoByKey.get(k) ?? 0))
  const falta = Math.max(0, periodGoal - periodInvest)

  const perMonth = useMemo(() => {
    const e = new Map<string, number>()
    const s = new Map<string, number>()
    for (const r of entradas) e.set(monthKeyOf(r.date), (e.get(monthKeyOf(r.date)) ?? 0) + r.valor)
    for (const r of gastos) s.set(monthKeyOf(r.date), (s.get(monthKeyOf(r.date)) ?? 0) + r.valor)
    return monthKeys.map((k) => {
      const ent = e.get(k) ?? 0
      const sai = s.get(k) ?? 0
      return { key: k, ent, sai, taxa: ent > 0 ? (ent - sai) / ent : Number.NaN }
    })
  }, [entradas, gastos, monthKeys])
  const entTot = sum(perMonth.map((m) => m.ent))
  const saiTot = sum(perMonth.map((m) => m.sai))
  const taxa = entTot > 0 ? (entTot - saiTot) / entTot : Number.NaN

  const cats = useMemo(() => {
    const spent = new Map<string, number>()
    for (const g of gastos) {
      const k = g.label.toLocaleLowerCase("pt-PT")
      spent.set(k, (spent.get(k) ?? 0) + g.valor)
    }
    return goals.rows
      .filter((r) => r.objectivoMensal != null && r.objectivoMensal > 0)
      .map((r) => {
        const goal = (r.objectivoMensal ?? 0) * monthKeys.length
        const gasto = spent.get(r.name.toLocaleLowerCase("pt-PT")) ?? 0
        return { name: r.name, goal, gasto, ratio: goal > 0 ? gasto / goal : 0 }
      })
      .sort((a, b) => b.ratio - a.ratio)
  }, [goals.rows, gastos, monthKeys.length])
  const cumpridos = cats.filter((c) => c.ratio <= 1).length

  return (
    <div className="resumo tab-view">
      <div className="tile-grid kpi-grid">
        <Kpi
          label={`Investido · ${periodLabel}`}
          value={avals.status === "ready" ? formatEuro(periodInvest) : "—"}
          tone={periodGoal > 0 && periodInvest >= periodGoal ? "good" : null}
          meta={periodGoal > 0 ? `objetivo ${formatEuroWhole(periodGoal)}` : "sem objetivo definido"}
        />
        <Kpi
          label="Falta investir"
          value={avals.status === "ready" && periodGoal > 0 ? formatEuro(falta) : "—"}
          tone={periodGoal > 0 && falta === 0 ? "good" : null}
          meta={periodGoal > 0 ? (falta === 0 ? "objetivo cumprido" : formatPercent(periodInvest / periodGoal) + " feito") : "define-o na base Meses"}
        />
        <Kpi
          label="Taxa de poupança"
          value={formatPercent(taxa)}
          tone={Number.isFinite(taxa) ? (taxa >= 0 ? "good" : "bad") : null}
          meta={`${formatEuroWhole(entTot - saiTot)} poupados`}
        />
        <Kpi
          label="Categorias no objetivo"
          value={goals.status === "ready" && cats.length ? `${cumpridos} de ${cats.length}` : "—"}
          tone={cats.length && cumpridos === cats.length ? "good" : cats.length - cumpridos > 0 ? "bad" : null}
          meta={cats.length - cumpridos > 0 ? `${cats.length - cumpridos} acima do objetivo` : "todas dentro"}
        />
      </div>

      <section className="bsec">
        <SectionHead
          index="01"
          title="Investimento"
          note="Compras registadas por mês. O traço é o objetivo do mês."
        />
        <LoadState status={avals.status} what="as avaliações" />
        {avals.status === "ready" ? (
          <MonthBars keys={chartKeys} values={invVals} goals={invGoals} label="Investimento por mês e objetivo" />
        ) : null}
      </section>

      {perMonth.length > 1 ? (
        <section className="bsec">
          <SectionHead index="02" title="Poupança por mês" note="Entradas menos saídas, em % das entradas." />
          <ul className="xbars">
            {perMonth.map((m) => (
              <li key={m.key}>
                <span className="xbars-name">{monthShort(m.key, true)}</span>
                <ShareBar ratio={Math.abs(m.taxa)} tone={m.taxa >= 0 ? "good" : "bad"} />
                <span className={`mono xbars-val ${m.taxa >= 0 ? "good-text" : "bad-text"}`}>{formatPercent(m.taxa)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="bsec">
        <SectionHead
          index={perMonth.length > 1 ? "03" : "02"}
          title="Objetivos por categoria"
          note={monthKeys.length > 1 ? `Objetivo mensal × ${monthKeys.length} meses.` : "Gasto do mês face ao objetivo."}
        />
        <LoadState status={goals.status} empty={!cats.length} what="objetivos" />
        {cats.length ? (
          <ul className="xbars goal-bars">
            {cats.map((c) => (
              <li key={c.name}>
                <span className="xbars-name">{c.name}</span>
                <ShareBar ratio={c.ratio} tone={c.ratio > 1 ? "bad" : undefined} />
                <span className={`mono xbars-val ${c.ratio > 1 ? "bad-text" : ""}`}>
                  {formatEuroWhole(c.gasto)} <span className="muted">/ {formatEuroWhole(c.goal)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  )
}
