import { useMemo, useState } from "react"
import {
  custoMensal,
  daysBetween,
  isLive,
  normId,
  subsByTipo,
  subsTotals,
  upcomingRenewals,
} from "../extrasCalc"
import { formatEuro, formatEuroWhole } from "../format"
import { useContas, useSubscricoes } from "../useExtras"
import { dateShort, Kpi, LoadState, SectionHead, ShareBar } from "./tabParts"

type Props = { today: string }

function inDays(today: string, date: string): string {
  const d = daysBetween(today, date)
  if (d === 0) return "hoje"
  if (d === 1) return "amanhã"
  return `em ${d} dias`
}

export function SubscricoesTab({ today }: Props) {
  const subs = useSubscricoes()
  const contas = useContas()
  const [showAll, setShowAll] = useState(false)
  const contaNome = useMemo(() => new Map(contas.rows.map((c) => [normId(c.id), c.nome])), [contas.rows])

  const totals = useMemo(() => subsTotals(subs.rows), [subs.rows])
  const proximas = useMemo(() => upcomingRenewals(subs.rows, today, 30), [subs.rows, today])
  const tipos = useMemo(() => subsByTipo(subs.rows), [subs.rows])
  const subidas = useMemo(
    () => subs.rows.filter((s) => isLive(s) && s.precoAnterior != null && s.valor != null && s.valor > s.precoAnterior),
    [subs.rows],
  )
  const live = useMemo(
    () =>
      subs.rows
        .filter(isLive)
        .sort((a, b) => {
          const pa = a.proxima ?? "9999"
          const pb = b.proxima ?? "9999"
          return pa < pb ? -1 : pa > pb ? 1 : a.nome.localeCompare(b.nome, "pt-PT")
        }),
    [subs.rows],
  )
  const visible = showAll ? live : live.slice(0, 12)
  const maxTipo = tipos[0]?.mensal ?? 0

  return (
    <div className="resumo tab-view">
      <LoadState status={subs.status} empty={!subs.rows.length} what="subscrições" />
      {subs.status === "ready" && subs.rows.length ? (
        <>
          <div className="tile-grid kpi-grid">
            <Kpi label="Custo mensal" value={formatEuro(totals.mensal)} meta={totals.variaveis ? `+ ${totals.variaveis} de valor variável` : "ciclos convertidos a mês"} />
            <Kpi label="Custo anual" value={formatEuro(totals.anual)} meta="sem as canceladas" />
            <Kpi
              label="Ativas"
              value={String(totals.ativas)}
              meta={totals.aConfirmar ? `${totals.aConfirmar} a confirmar` : "nenhuma por confirmar"}
            />
            <Kpi
              label="Próximos 30 dias"
              value={formatEuro(proximas.reduce((t, s) => t + (s.valor ?? 0), 0))}
              meta={`${proximas.length} renovações`}
            />
          </div>

          {proximas.length ? (
            <section className="bsec">
              <SectionHead index="01" title="A renovar" note="Nos próximos 30 dias." />
              <ul className="cat-mov-list xlist">
                {proximas.map((s) => (
                  <li key={s.id}>
                    <span className="cat-mov-date mono">{dateShort(s.proxima)}</span>
                    <span className="cat-mov-desc">
                      {s.nome}
                      <span className="muted"> · {inDays(today, s.proxima ?? today)}</span>
                    </span>
                    <span className="cat-mov-val mono">{s.valor != null ? formatEuro(s.valor) : "—"}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="bsec">
            <SectionHead index={proximas.length ? "02" : "01"} title="Por tipo" note="Custo mensal equivalente." />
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
            <SectionHead
              index={proximas.length ? "03" : "02"}
              title="Todas"
              note={
                subidas.length
                  ? `${subidas.length} ${subidas.length === 1 ? "subiu" : "subiram"} de preço.`
                  : "Por próxima renovação."
              }
            />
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
                  {visible.map((s) => {
                    const mensal = custoMensal(s.valor, s.ciclo)
                    const subiu = s.precoAnterior != null && s.valor != null && s.valor > s.precoAnterior
                    return (
                      <tr key={s.id}>
                        <td>
                          <span className="xname">{s.nome}</span>
                          <span className="xsub">
                            {[s.tipo, s.ciclo, s.estado === "A confirmar" ? "a confirmar" : null].filter(Boolean).join(" · ")}
                          </span>
                        </td>
                        <td className={`num mono ${subiu ? "bad-text" : ""}`}>
                          {s.valor != null ? formatEuro(s.valor) : "—"}
                          {subiu ? <span className="xsub">antes {formatEuro(s.precoAnterior ?? 0)}</span> : null}
                        </td>
                        <td className="num mono hide-sm">{mensal != null ? formatEuro(mensal) : "variável"}</td>
                        <td className="hide-sm">{contaNome.get(normId(s.contaId)) ?? "—"}</td>
                        <td className="num mono">{dateShort(s.proxima)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {live.length > 12 ? (
              <button type="button" className="text-btn" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Mostrar menos" : `Mostrar todas (${live.length})`}
              </button>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  )
}
