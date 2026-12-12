import { useMemo } from "react"
import {
  jurosByConta,
  jurosLiquidos,
  lastMonthKeys,
  latestSnapshots,
  monthKeyOf,
  normId,
} from "../extrasCalc"
import { formatEuro, formatPercent, sum } from "../format"
import type { DateRange } from "../types"
import { useContas, useJuros, useSaldos } from "../useExtras"
import { dateShort, Kpi, LoadState, MonthBars, SectionHead } from "./tabParts"

type Props = { range: DateRange; todayKey: string; periodLabel: string }

const POUPANCA = new Set(["Poupança", "Férias"])

export function JurosTab({ range, todayKey, periodLabel }: Props) {
  const juros = useJuros()
  const contas = useContas()
  const since = `${lastMonthKeys(todayKey, 3)[0]}-01`
  const saldos = useSaldos(since)
  const keys = useMemo(() => lastMonthKeys(todayKey, 12), [todayKey])

  const contaNome = useMemo(() => new Map(contas.rows.map((c) => [normId(c.id), c.nome])), [contas.rows])
  const inPeriod = useMemo(
    () =>
      juros.rows
        .filter((j) => j.date >= range.start && j.date < range.endExclusive)
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [juros.rows, range],
  )
  const liqPeriod = sum(inPeriod.map(jurosLiquidos))
  const custosPeriod = sum(inPeriod.map((j) => j.imposto + j.comissoes))
  const liqTotal = sum(juros.rows.map(jurosLiquidos))
  const porConta = useMemo(() => jurosByConta(juros.rows), [juros.rows])
  const monthly = useMemo(() => {
    const m = new Map<string, number>()
    for (const j of juros.rows) m.set(monthKeyOf(j.date), (m.get(monthKeyOf(j.date)) ?? 0) + jurosLiquidos(j))
    return keys.map((k) => m.get(k) ?? 0)
  }, [juros.rows, keys])

  const poupanca = useMemo(() => {
    const snaps = latestSnapshots(saldos.rows)
    let total = 0
    for (const s of snaps.values()) for (const [r, v] of s.byRubrica) if (POUPANCA.has(r)) total += v
    return total
  }, [saldos.rows])
  // Annualised yield on what is in savings, from the last 12 months of net interest.
  const yieldEst = poupanca > 0 ? sum(monthly) / poupanca : Number.NaN
  const firstNonZero = monthly.findIndex((v) => v > 0)
  const barKeys = firstNonZero > 0 ? keys.slice(firstNonZero) : keys
  const barVals = firstNonZero > 0 ? monthly.slice(firstNonZero) : monthly

  return (
    <div className="resumo tab-view">
      <LoadState status={juros.status} empty={!juros.rows.length} what="juros" />
      {juros.status === "ready" && juros.rows.length ? (
        <>
          <div className="tile-grid kpi-grid">
            <Kpi
              label={`Juros líquidos · ${periodLabel}`}
              value={formatEuro(liqPeriod)}
              tone={liqPeriod > 0 ? "good" : null}
              meta={`${inPeriod.length} registos`}
            />
            <Kpi label="Impostos e comissões" value={formatEuro(custosPeriod)} meta="no mesmo período" />
            <Kpi label="Total ganho" value={formatEuro(liqTotal)} meta={`desde ${dateShort(juros.rows.reduce((m, j) => (j.date < m ? j.date : m), juros.rows[0].date))}`} />
            <Kpi
              label="Total em poupança"
              value={saldos.status === "ready" ? formatEuro(poupanca) : "—"}
              meta={
                saldos.status === "ready" && Number.isFinite(yieldEst)
                  ? `rende ~${formatPercent(yieldEst)} ao ano`
                  : "Poupança + Férias"
              }
            />
          </div>

          <section className="bsec">
            <SectionHead index="01" title="Por mês" note="Juros líquidos recebidos em cada mês." />
            <MonthBars keys={barKeys} values={barVals} label="Juros líquidos por mês" />
          </section>

          <section className="bsec">
            <SectionHead index="02" title="Por conta" note="Desde o primeiro registo." />
            <div className="xtable-wrap">
              <table className="xtable">
                <thead>
                  <tr>
                    <th>Conta</th>
                    <th className="num">Bruto</th>
                    <th className="num hide-sm">Impostos</th>
                    <th className="num">Líquido</th>
                    <th className="num">Taxa</th>
                  </tr>
                </thead>
                <tbody>
                  {porConta.map((c) => (
                    <tr key={c.contaId}>
                      <td>
                        <span className="xname">{contaNome.get(c.contaId) ?? "Sem conta"}</span>
                        <span className="xsub">{c.count} registos</span>
                      </td>
                      <td className="num mono">{formatEuro(c.bruto)}</td>
                      <td className="num mono hide-sm">{formatEuro(c.imposto)}</td>
                      <td className="num mono good-text">{formatEuro(c.liquido)}</td>
                      <td className="num mono">{c.taxa != null ? formatPercent(c.taxa) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bsec">
            <SectionHead index="03" title="Registos" note={periodLabel} />
            {inPeriod.length ? (
              <ul className="cat-mov-list xlist">
                {inPeriod.map((j) => (
                  <li key={j.id}>
                    <span className="cat-mov-date mono">{dateShort(j.date)}</span>
                    <span className="cat-mov-desc">
                      {j.registo || j.tipo || "Juros"}
                      <span className="muted"> · {contaNome.get(normId(j.contaIds[0])) ?? "—"}</span>
                    </span>
                    <span className="cat-mov-val mono good-text">{formatEuro(jurosLiquidos(j))}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tab-state muted">Sem juros registados neste período.</p>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
