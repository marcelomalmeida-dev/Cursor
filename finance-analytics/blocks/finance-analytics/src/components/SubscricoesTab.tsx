import { useMemo, useState } from "react"
import {
  custoMensal,
  daysBetween,
  isLive,
  normId,
  previousRange,
  subsByTipo,
  subsInPeriod,
  subsTotals,
  upcomingRenewals,
  type Alert,
  type Debito,
  type SubPeriod,
  type SubStatus,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole, sum } from "../format"
import type { DateRange, MoneyRow } from "../types"
import { useContas, useRangeGastos, useSubscricoes } from "../useExtras"
import { AlertStrip, dateShort, Delta, Kpi, LoadState, SectionHead, ShareBar } from "./tabParts"

type Props = {
  range: DateRange
  today: string
  periodLabel: string
  prevLabel: string
  gastos: MoneyRow[]
  gastosReady: boolean
}

const STATUS_LABEL: Record<SubStatus, string> = {
  "em-falta": "em falta",
  "mais-caro": "mais caro",
  "a-renovar": "a renovar",
  pago: "pago",
  "sem-previsto": "—",
}

function toDebitos(rows: MoneyRow[]): Debito[] {
  return rows
    .filter((r) => r.subscricaoId)
    .map((r) => ({ date: r.date, valor: r.valor, subscricaoId: r.subscricaoId as string }))
}

function inDays(today: string, date: string): string {
  const d = daysBetween(today, date)
  if (d === 0) return "hoje"
  if (d === 1) return "amanhã"
  return `em ${d} dias`
}

export function SubscricoesTab({ range, today, periodLabel, prevLabel, gastos, gastosReady }: Props) {
  const prev = useMemo(() => previousRange(range), [range])
  const subs = useSubscricoes()
  const contas = useContas()
  const prevGastos = useRangeGastos(prev)
  const [showAll, setShowAll] = useState(false)
  const contaNome = useMemo(() => new Map(contas.rows.map((c) => [normId(c.id), c.nome])), [contas.rows])

  const debNow = useMemo(() => toDebitos(gastos), [gastos])
  const debPrev = useMemo(() => toDebitos(prevGastos.rows), [prevGastos.rows])
  const rows = useMemo(() => subsInPeriod(subs.rows, debNow, range, today), [subs.rows, debNow, range, today])
  const pagoNow = sum(debNow.map((d) => d.valor))
  const pagoPrev = sum(debPrev.map((d) => d.valor))
  const previsto = sum(rows.map((r) => r.previsto ?? 0))
  const totals = useMemo(() => subsTotals(subs.rows), [subs.rows])
  const tipos = useMemo(() => subsByTipo(subs.rows), [subs.rows])
  const maxTipo = tipos[0]?.mensal ?? 0
  const subidas = subs.rows.filter((s) => isLive(s) && s.precoAnterior != null && s.valor != null && s.valor > s.precoAnterior)

  const alerts = useMemo(() => {
    const out: Alert[] = []
    for (const r of rows) {
      if (r.status === "em-falta")
        out.push({ tone: "bad", text: `${r.sub.nome}: débito previsto a ${dateShort(r.missing[0])} sem gasto ligado.` })
      if (r.status === "mais-caro") {
        const max = Math.max(...r.debitos.map((d) => d.valor))
        out.push({ tone: "bad", text: `${r.sub.nome} cobrou ${formatEuro(max)}, acima dos ${formatEuro(r.sub.valor ?? 0)} registados.` })
      }
    }
    for (const s of upcomingRenewals(subs.rows, today, 7)) {
      out.push({
        tone: "note",
        text: `${s.nome} renova ${inDays(today, s.proxima ?? today)}${s.valor != null ? ` (${formatEuro(s.valor)})` : ""}.`,
      })
    }
    for (const s of subidas) {
      out.push({ tone: "note", text: `${s.nome} subiu de ${formatEuro(s.precoAnterior ?? 0)} para ${formatEuro(s.valor ?? 0)}.` })
    }
    return out
  }, [rows, subs.rows, today, subidas])

  const live = useMemo(
    () =>
      subs.rows.filter(isLive).sort((a, b) => {
        const pa = a.proxima ?? "9999"
        const pb = b.proxima ?? "9999"
        return pa < pb ? -1 : pa > pb ? 1 : a.nome.localeCompare(b.nome, "pt-PT")
      }),
    [subs.rows],
  )

  const line = (r: SubPeriod) => {
    const dates = r.debitos.length
      ? r.debitos.map((d) => dateShort(d.date)).join(", ")
      : r.upcoming.length
        ? `${dateShort(r.upcoming[0])} · ${inDays(today, r.upcoming[0])}`
        : r.missing.length
          ? `previsto a ${dateShort(r.missing[0])}`
          : ""
    const bad = r.status === "em-falta" || r.status === "mais-caro"
    return (
      <li key={r.sub.id} className="sub-line">
        <span className={`sub-chip st-${r.status}`}>{STATUS_LABEL[r.status]}</span>
        <span className="sub-name">
          {r.sub.nome}
          <span className="xsub">{dates}</span>
        </span>
        <span className={`mono sub-val ${bad ? "bad-text" : ""}`}>
          {r.debitos.length ? formatEuro(r.pago) : r.previsto != null ? formatEuro(r.previsto) : "variável"}
          {r.debitos.length && r.previsto != null && Math.abs(r.pago - r.previsto) >= 0.01 ? (
            <span className="xsub">previsto {formatEuro(r.previsto)}</span>
          ) : null}
        </span>
      </li>
    )
  }

  return (
    <div className="resumo tab-view">
      <LoadState status={subs.status} empty={!subs.rows.length} what="subscrições" />
      {subs.status === "ready" && subs.rows.length ? (
        <>
          <AlertStrip alerts={alerts} />

          <div className="tile-grid kpi-grid">
            <Kpi
              label={`Debitado · ${periodLabel}`}
              value={gastosReady ? formatEuro(pagoNow) : "—"}
              meta={
                <Delta
                  value={prevGastos.status === "ready" && gastosReady ? pagoNow - pagoPrev : null}
                  vs={prevLabel}
                  fmt={formatEuroWhole}
                  invert
                />
              }
            />
            <Kpi
              label="Previsto no período"
              value={formatEuro(previsto)}
              meta={
                rows.some((r) => r.previsto == null)
                  ? `sem contar ${rows.filter((r) => r.previsto == null).length} de valor variável`
                  : `${rows.length} subscrições com débito`
              }
            />
            <Kpi
              label="Custo mensal"
              value={formatEuro(totals.mensal)}
              meta={`${totals.ativas} ativas${totals.aConfirmar ? ` · ${totals.aConfirmar} a confirmar` : ""} · ${formatEuroWhole(totals.anual)}/ano`}
            />
          </div>

          <section className="bsec">
            <SectionHead index="01" title="No período" note="Débitos ligados a cada subscrição, face ao previsto." />
            {rows.length ? <ul className="sub-list">{rows.map(line)}</ul> : <p className="tab-state muted">Nenhum débito previsto em {periodLabel}.</p>}
          </section>

          <section className="bsec">
            <SectionHead index="02" title="Por tipo" note="Custo mensal equivalente das subscrições ativas." />
            <ul className="xbars">
              {tipos.map((t) => (
                <li key={t.tipo}>
                  <span className="xbars-name">
                    {t.tipo} <span className="muted">· {t.count}</span>
                  </span>
                  <ShareBar ratio={maxTipo > 0 ? t.mensal / maxTipo : 0} />
                  <span className="mono xbars-val">{formatEuroWhole(t.mensal)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bsec">
            <button type="button" className="text-btn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
              {showAll ? "Esconder lista completa" : `Ver todas (${live.length})`}
            </button>
            {showAll ? (
              <div className="xtable-wrap">
                <table className="xtable">
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th className="num">Valor</th>
                      <th className="num hide-sm">Por mês</th>
                      <th className="hide-sm">Conta</th>
                      <th className="num">Renova</th>
                    </tr>
                  </thead>
                  <tbody>
                    {live.map((s) => {
                      const mensal = custoMensal(s.valor, s.ciclo)
                      return (
                        <tr key={s.id}>
                          <td>
                            <span className="xname">{s.nome}</span>
                            <span className="xsub">
                              {[s.tipo, s.ciclo, s.estado === "A confirmar" ? "a confirmar" : null].filter(Boolean).join(" · ")}
                            </span>
                          </td>
                          <td className="num mono">{s.valor != null ? formatEuro(s.valor) : "—"}</td>
                          <td className="num mono hide-sm">{mensal != null ? formatEuro(mensal) : "variável"}</td>
                          <td className="hide-sm">{contaNome.get(normId(s.contaId)) ?? "—"}</td>
                          <td className="num mono">{dateShort(s.proxima)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  )
}
