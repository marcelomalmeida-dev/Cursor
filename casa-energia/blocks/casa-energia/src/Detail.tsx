import { useState } from "react"
import type { Alerta, Appliance, Room } from "./model"
import { kwhPeriodo } from "./model"
import { data, euro, kwh, watts } from "./format"
import { COPY, alertaTexto, estadoNome, notaTexto, type Lang } from "./i18n"
import { logoMarca } from "./logos"

type Props = {
  a: Appliance
  room?: Room
  pisoNome: string
  dias: number
  periodoLabel: string
  tarifa: number
  theme: "light" | "dark"
  lang: Lang
  alertas: Alerta[]
  onBack: () => void
  onToggleAvaria: () => void
}

type Aba = "consumo" | "dados"

function Campo({ label, value, wide }: { label: string; value?: string; wide?: boolean }) {
  return (
    <div className={wide ? "wide" : undefined}>
      <div className="lbl">{label}</div>
      <div className="v">{value?.trim() ? value : "—"}</div>
    </div>
  )
}

export function Detail({ a, room, pisoNome, dias, periodoLabel, tarifa, theme, lang, alertas, onBack, onToggleAvaria }: Props) {
  const t = COPY[lang]
  const [aba, setAba] = useState<Aba>("consumo")
  const logo = logoMarca(a.marca, theme)
  const k = kwhPeriodo(a.diario, dias)
  const ult30 = a.diario.slice(-30)
  const media = ult30.reduce((s, v) => s + v, 0) / ult30.length
  const max = Math.max(...ult30, 0.001)
  const bw = 100 / ult30.length
  const nota = notaTexto(lang, a.id, a.nota)

  return (
    <div className="card">
      <button className="back" onClick={onBack}>
        {t.voltar}
      </button>
      <h3>{a.nome}</h3>
      <div className="sub">
        <span className={`dot ${a.estado}`} />
        {estadoNome(lang, a.estado)}
        {room && (
          <span>
            · {room.nome}, {pisoNome}
          </span>
        )}
      </div>

      <div className="seg card-tabs" role="tablist" aria-label={t.ficha}>
        <button role="tab" aria-selected={aba === "consumo"} aria-pressed={aba === "consumo"} onClick={() => setAba("consumo")}>
          {t.abaConsumo}
        </button>
        <button role="tab" aria-selected={aba === "dados"} aria-pressed={aba === "dados"} onClick={() => setAba("dados")}>
          {t.dados}
        </button>
      </div>

      {aba === "consumo" ? (
        <>
          <div className="facts">
            <div>
              <div className="lbl">{t.agora}</div>
              <div className="v">{a.estado === "sem-sinal" ? "—" : watts(a.agora)}</div>
            </div>
            <div>
              <div className="lbl">{t.nominal}</div>
              <div className="v">{watts(a.potencia)}</div>
            </div>
            <div>
              <div className="lbl">
                {t.consumo}, {periodoLabel}
              </div>
              <div className="v">{kwh(k)}</div>
            </div>
            <div>
              <div className="lbl">
                {t.custoPeriodo}, {periodoLabel}
              </div>
              <div className="v">{euro(k * tarifa)}</div>
            </div>
            <div>
              <div className="lbl">{t.media}</div>
              <div className="v">{kwh(media)}</div>
            </div>
            <div>
              <div className="lbl">{t.manutencao}</div>
              <div className="v">{a.ultimaManutencao ? data(a.ultimaManutencao) : "—"}</div>
            </div>
          </div>

          <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-label={t.spark}>
            {ult30.map((v, i) => {
              const h = v > 0 ? Math.max(1.5, (v / max) * 40) : 1.5
              return <rect key={i} className={v > 0 ? "" : "z"} x={i * bw + 0.3} y={40 - h} width={bw - 0.6} height={h} />
            })}
          </svg>
          <div className="spark-lbl">
            <span>{t.ha30}</span>
            <span>{t.hojeTexto}</span>
          </div>

          {alertas.map((al, i) => {
            const texto = alertaTexto(lang, al)
            return (
              <p key={i} className={`alert ${al.tom}`}>
                <span className={`dot ${al.tom}`} />
                {texto[0].toUpperCase() + texto.slice(1)}
              </p>
            )
          })}
          {nota && <p className="note">{nota}</p>}
        </>
      ) : (
        <div className="facts">
          <div>
            <div className="lbl">{t.marca}</div>
            <div className="v marca">
              {logo && <img className="logo-marca" src={logo} alt="" />}
              <span>{a.marca?.trim() ? a.marca : "—"}</span>
            </div>
          </div>
          <Campo label={t.modelo} value={a.modelo} />
          <Campo label={t.serie} value={a.serie} wide />
        </div>
      )}

      <button className="btn" onClick={onToggleAvaria}>
        {a.estado === "avariado" ? t.reparado : t.avariado}
      </button>
    </div>
  )
}
