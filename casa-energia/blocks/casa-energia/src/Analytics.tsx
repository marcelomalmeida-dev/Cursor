import { fatiasDivisao, maiorSubida, mediaSemana, porPiso } from "./model"
import { euro, kwh, parte, pct } from "./format"
import { COPY, aparelhoNome, divisaoNome, pisoNome, type Lang } from "./i18n"
import { kwhPeriodo, type Appliance, type Piso, type Room } from "./model"

type Props = {
  lang: Lang
  aparelhos: Appliance[]
  rooms: Room[]
  dias: number
  periodo: "hoje" | "7d" | "30d"
  tarifa: number
  faturaKwh: number
  divisao: string | null
  hoje: Date
  onPick: (id: string) => void
}

function Linha({ nome, k, parteK }: { nome: string; k: number; parteK: number }) {
  return (
    <div className="an-row">
      <span>{nome}</span>
      <span className="mono">{kwh(k)}</span>
      <span className="mono muted">{parte(parteK)}</span>
      <span className="bar">
        <i style={{ width: `${Math.max(2, parteK * 100)}%` }} />
      </span>
    </div>
  )
}

export function Analytics({ lang, aparelhos, rooms, dias, periodo, tarifa, faturaKwh, divisao, hoje, onPick }: Props) {
  const t = COPY[lang]
  const lista = divisao ? aparelhos.filter((a) => a.divisao === divisao) : aparelhos
  const pisos = porPiso(lista, rooms, dias)
  const divs = fatiasDivisao(lista, rooms, dias)
  const semana = mediaSemana(lista, hoje)
  const subida = maiorSubida(lista, dias)
  const soma = lista.reduce((s, a) => s + kwhPeriodo(a.diario, dias), 0)
  const nomeAp = (id: string) => {
    const a = aparelhos.find((x) => x.id === id)
    return a ? aparelhoNome(lang, a.id, a.nome) : id
  }
  const nomeDiv = (id: string) => {
    const r = rooms.find((x) => x.id === id)
    return r ? divisaoNome(lang, r.id, r.nome) : id
  }

  return (
    <div className="analise">
      <p className="an-lead">
        {t.consumoCasa}: <span className="mono">{kwh(soma)}</span>
        {" · "}
        <span className="mono">{euro(soma * tarifa)}</span>
      </p>

      {!divisao && (
        <section>
          <h3>{t.porPiso}</h3>
          {pisos.map((f) => (
            <Linha key={f.id} nome={pisoNome(lang, f.id as Piso)} k={f.kwh} parteK={f.parte} />
          ))}
        </section>
      )}

      <section>
        <h3>{t.porDivisao}</h3>
        {divs.map((f) => (
          <Linha key={f.id} nome={nomeDiv(f.id)} k={f.kwh} parteK={f.parte} />
        ))}
      </section>

      <section>
        <h3>{t.mediaDia}</h3>
        <div className="an-pair">
          <div>
            <div className="lbl">{t.uteis}</div>
            <div className="v mono">{kwh(semana.uteis)}</div>
          </div>
          <div>
            <div className="lbl">{t.fimSemana}</div>
            <div className="v mono">{kwh(semana.fimSemana)}</div>
          </div>
        </div>
      </section>

      <section>
        <h3>{t.maiorSubida}</h3>
        {subida ? (
          <button className="an-rise" onClick={() => onPick(subida.id)}>
            <span>{nomeAp(subida.id)}</span>
            <span className="mono up">{pct(subida.delta)}</span>
            <small>
              {kwh(subida.atual)} {t.faceAnterior}
            </small>
          </button>
        ) : (
          <p className="muted">{t.semSubida}</p>
        )}
      </section>

      {!divisao && periodo === "30d" && (
        <section>
          <h3>{t.contador}</h3>
          <div className="an-pair">
            <div>
              <div className="lbl">{t.soma}</div>
              <div className="v mono">{kwh(soma)}</div>
            </div>
            <div>
              <div className="lbl">{t.semTomada}</div>
              <div className="v mono">{kwh(Math.max(0, faturaKwh - soma))}</div>
            </div>
          </div>
          <p className="muted an-meter">
            {t.contador}: <span className="mono">{kwh(faturaKwh)}</span>
          </p>
        </section>
      )}
    </div>
  )
}
