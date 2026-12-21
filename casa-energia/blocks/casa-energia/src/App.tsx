import { useEffect, useMemo, useState } from "react"
import { Analytics } from "./Analytics"
import { FloorPlan } from "./FloorPlan"
import { House3D, type Vista } from "./House3D"
import { Detail } from "./Detail"
import { euro, kwh, pct, setFormatLang, tarifaFmt, watts } from "./format"
import { COPY, LANGS, alertaTexto, aparelhoNome, divisaoNome, estadoNome, pisoNome, type Lang } from "./i18n"
import {
  PISOS,
  PERIODO_DIAS,
  alertas as calcAlertas,
  kwhPeriodo,
  porDivisao as calcPorDivisao,
  variacao,
  type Estado,
  type Periodo,
  type Piso,
} from "./model"
import { ALPENDRE, CONTORNO, JANELAS, MOBILIA, POLIGONO, PORTAS } from "./sample"
import { useCasaData } from "./useCasaData"

const ESTADOS: Estado[] = ["ligado", "espera", "sem-sinal", "avariado"]

function Delta({ v, anterior, sem, vs }: { v: number | null; anterior: string; sem: string; vs: string }) {
  if (v === null) return <span className="cmp">{sem}</span>
  return (
    <span className="cmp">
      <span className={v > 0.02 ? "up" : v < -0.02 ? "down" : ""}>{pct(v)}</span> {vs} {anterior}
    </span>
  )
}

const TOP = 8

type Painel = "consumo" | "analise"

type Props = {
  theme: "light" | "dark"
  storageKey: string
  /** Estado inicial, usado pela pré-visualização. */
  initial?: {
    periodo?: Periodo
    sel?: string
    divisao?: string
    piso?: Piso
    vista?: Vista
    modo?: "3d" | "planta"
    lang?: Lang
    painel?: Painel
  }
}

function ler(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function gravar(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // sem armazenamento: a escolha vale só nesta sessão
  }
}

export function App({ theme, storageKey, initial }: Props) {
  const { rooms, aparelhos, setEstado, tarifa, faturaKwh } = useCasaData(storageKey)
  const langKey = `casa-energia:${storageKey}:lang`
  const painelKey = `casa-energia:${storageKey}:painel`
  const [lang, setLangState] = useState<Lang>(() => {
    if (initial?.lang === "en" || initial?.lang === "pt") return initial.lang
    const saved = ler(langKey)
    return saved === "en" ? "en" : "pt"
  })
  const [painel, setPainelState] = useState<Painel>(() => {
    if (initial?.painel === "analise" || initial?.painel === "consumo") return initial.painel
    return ler(painelKey) === "analise" ? "analise" : "consumo"
  })
  const setLang = (next: Lang) => {
    setLangState(next)
    gravar(langKey, next)
  }
  const setPainel = (next: Painel) => {
    setPainelState(next)
    gravar(painelKey, next)
  }
  setFormatLang(lang)
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "pt-PT"
  }, [lang])
  const t = COPY[lang]

  const [periodo, setPeriodo] = useState<Periodo>(initial?.periodo ?? "7d")
  const [divisao, setDivisao] = useState<string | null>(initial?.divisao ?? null)
  const [sel, setSel] = useState<string | null>(initial?.sel ?? null)
  const [todos, setTodos] = useState(false)
  const pisoDe = (roomId: string) => rooms.find((r) => r.id === roomId)?.piso ?? "rc"
  const [piso, setPiso] = useState<Piso>(
    initial?.piso ?? (initial?.divisao ? pisoDe(initial.divisao) : initial?.sel ? pisoDe(aparelhos.find((a) => a.id === initial.sel)?.divisao ?? "") : "rc"),
  )
  const [modo, setModo] = useState<"3d" | "planta">(initial?.modo ?? "3d")
  const [todosPisos, setTodosPisos] = useState(initial?.vista === "todos" || (!initial?.piso && !initial?.sel && !initial?.divisao))
  const vista: Vista = modo === "3d" && todosPisos ? "todos" : piso
  const verPiso = (p: Piso) => {
    setPiso(p)
    setTodosPisos(false)
  }
  /** Seleciona um aparelho e mostra o piso dele (na casa toda, fica na casa toda). */
  const pick = (id: string | null) => {
    setSel(id)
    const a = id ? aparelhos.find((x) => x.id === id) : undefined
    if (a) setPiso(pisoDe(a.divisao))
  }

  const periodos: { id: Periodo; label: string; texto: string; anterior: string }[] = [
    { id: "hoje", label: t.hoje, texto: t.hojeTexto, anterior: t.ontem },
    { id: "7d", label: t.dias7, texto: t.dias7Texto, anterior: t.antes7 },
    { id: "30d", label: t.dias30, texto: t.dias30Texto, anterior: t.antes30 },
  ]
  const p = periodos.find((x) => x.id === periodo)!
  const dias = PERIODO_DIAS[periodo]

  const roomsL = useMemo(
    () => rooms.map((r) => ({ ...r, nome: divisaoNome(lang, r.id, r.nome) })),
    [rooms, lang],
  )
  const aparelhosL = useMemo(
    () => aparelhos.map((a) => ({ ...a, nome: aparelhoNome(lang, a.id, a.nome) })),
    [aparelhos, lang],
  )

  const total = useMemo(() => aparelhos.reduce((s, a) => s + kwhPeriodo(a.diario, dias), 0), [aparelhos, dias])
  const totalAnt = useMemo(() => aparelhos.reduce((s, a) => s + kwhPeriodo(a.diario, dias, 1), 0), [aparelhos, dias])
  const agora = aparelhos.reduce((s, a) => s + (a.estado === "sem-sinal" ? 0 : a.agora), 0)
  const ligados = aparelhos.filter((a) => a.estado === "ligado").length
  const alertas = useMemo(() => calcAlertas(aparelhos), [aparelhos])
  const porDivisao = useMemo(() => calcPorDivisao(aparelhos, dias), [aparelhos, dias])

  const lista = useMemo(
    () =>
      aparelhosL
        .filter((a) => divisao === null || a.divisao === divisao)
        .map((a) => ({ a, k: kwhPeriodo(a.diario, dias) }))
        .sort((x, y) => y.k - x.k),
    [aparelhosL, divisao, dias],
  )
  const maxK = Math.max(...lista.map((x) => x.k), 0.001)
  const somaLista = lista.reduce((s, x) => s + x.k, 0)
  const atual = sel ? aparelhosL.find((a) => a.id === sel) : undefined
  const roomNome = (id: string) => roomsL.find((r) => r.id === id)?.nome ?? id
  const kwhPiso = (p: Piso) =>
    aparelhos.filter((a) => pisoDe(a.divisao) === p).reduce((s, a) => s + kwhPeriodo(a.diario, dias), 0)
  const hoje = useMemo(() => new Date(), [])

  return (
    <div className="app" data-theme={theme} lang={lang === "en" ? "en" : "pt"}>
      <div className="head">
        <div className="brand">
          <svg className="mark" width="22" height="22" viewBox="10 70 432 372" aria-hidden="true">
            <g fill="var(--bright)">
              <rect x="36" y="132" width="328" height="24" />
              <rect x="116" y="244" width="252" height="24" />
              <rect x="20" y="356" width="344" height="24" />
              <rect x="388" y="80" width="24" height="352" />
            </g>
            <rect x="368" y="224" width="64" height="64" fill="var(--signal)" />
          </svg>
          <h1>{t.titulo}</h1>
        </div>
        <div className="head-tools">
          <div className="seg" role="group" aria-label={t.idioma}>
            {LANGS.map((x) => (
              <button key={x.id} aria-pressed={lang === x.id} onClick={() => setLang(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label={t.periodo}>
            {periodos.map((x) => (
              <button key={x.id} aria-pressed={periodo === x.id} onClick={() => setPeriodo(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="lbl">
            {t.consumo}, {p.texto}
          </div>
          <div className="val mono">{kwh(total)}</div>
          <Delta v={variacao(total, totalAnt)} anterior={p.anterior} sem={t.semComparacao} vs={t.vs} />
        </div>
        <div className="kpi">
          <div className="lbl">{t.custo}</div>
          <div className="val mono">{euro(total * tarifa)}</div>
          <span className="cmp">{t.tarifa(tarifaFmt(tarifa))}</span>
        </div>
        <div className="kpi">
          <div className="lbl">{t.potencia}</div>
          <div className="val mono">{watts(agora)}</div>
          <span className="cmp">{t.ligados(ligados, aparelhos.length)}</span>
        </div>
      </div>

      {alertas.length > 0 && (
        <div className="watch">
          <span className="t">{t.controlar}</span>
          {alertas.map((al, i) => (
            <button
              key={i}
              onClick={() => {
                setDivisao(null)
                pick(al.id)
              }}
            >
              <span className={`dot ${al.tom}`} />
              <span>
                <b>{aparelhoNome(lang, al.id, al.aparelho)}</b> {alertaTexto(lang, al)}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="body">
        <div>
          <div className="view-bar">
            <div className="pisos" role="group" aria-label={t.piso}>
              {modo === "3d" && (
                <button
                  aria-pressed={vista === "todos"}
                  onClick={() => {
                    setTodosPisos(true)
                    setDivisao(null)
                  }}
                >
                  {t.casaToda}
                  <span className="mono">{kwh(total)}</span>
                </button>
              )}
              {PISOS.map((x) => (
                <button
                  key={x.id}
                  aria-pressed={vista === x.id}
                  onClick={() => {
                    verPiso(x.id)
                    setDivisao(null)
                    setSel(null)
                  }}
                >
                  {pisoNome(lang, x.id)}
                  <span className="mono">{kwh(kwhPiso(x.id))}</span>
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label={t.vista}>
              <button aria-pressed={modo === "3d"} onClick={() => setModo("3d")}>
                3D
              </button>
              <button aria-pressed={modo === "planta"} onClick={() => setModo("planta")}>
                {t.planta}
              </button>
            </div>
          </div>
          {modo === "3d" ? (
            <House3D
              vista={vista}
              theme={theme}
              lang={lang}
              rooms={roomsL}
              contorno={CONTORNO}
              mobilia={MOBILIA}
              portas={PORTAS}
              janelas={JANELAS}
              poligono={POLIGONO}
              alpendre={ALPENDRE}
              aparelhos={aparelhosL}
              dias={dias}
              porDivisao={porDivisao}
              divisao={divisao}
              selecionado={sel}
              onRoom={(id) => {
                setDivisao((d) => (d === id ? null : id))
                setSel(null)
              }}
              onPick={(id) => pick(sel === id ? null : id)}
              onPiso={verPiso}
            />
          ) : (
            <FloorPlan
              piso={piso}
              contorno={CONTORNO[piso]}
              poligono={POLIGONO[piso]}
              rooms={roomsL}
              aparelhos={aparelhosL}
              dias={dias}
              porDivisao={porDivisao}
              divisao={divisao}
              selecionado={sel}
              ariaLabel={t.plantaAria}
              onRoom={(id) => {
                setDivisao((d) => (d === id ? null : id))
                setSel(null)
              }}
              onPick={(id) => pick(sel === id ? null : id)}
            />
          )}
          <div className="legend">
            {ESTADOS.map((e) => (
              <span key={e}>
                <span className={`dot ${e}`} />
                {estadoNome(lang, e)}
              </span>
            ))}
            <span>{modo === "3d" ? t.corDivisao : t.tamanhoConsumo}</span>
            {modo === "3d" && <span className="hint">{t.arrasta}</span>}
          </div>
        </div>

        <div className="side">
          {atual ? (
            <Detail
              key={atual.id}
              a={atual}
              room={roomsL.find((r) => r.id === atual.divisao)}
              pisoNome={pisoNome(lang, pisoDe(atual.divisao))}
              dias={dias}
              periodoLabel={p.texto}
              tarifa={tarifa}
              theme={theme}
              lang={lang}
              alertas={alertas.filter((x) => x.id === atual.id)}
              onBack={() => setSel(null)}
              onToggleAvaria={() => setEstado(atual.id, atual.estado === "avariado" ? "espera" : "avariado")}
            />
          ) : (
            <>
              <div className="underline-tabs" role="tablist" aria-label={t.consumo}>
                <button
                  role="tab"
                  className={painel === "consumo" ? "utab active" : "utab"}
                  aria-selected={painel === "consumo"}
                  onClick={() => setPainel("consumo")}
                >
                  {t.abaConsumo}
                </button>
                <button
                  role="tab"
                  className={painel === "analise" ? "utab active" : "utab"}
                  aria-selected={painel === "analise"}
                  onClick={() => setPainel("analise")}
                >
                  {t.abaAnalise}
                </button>
              </div>
              <h2>
                {divisao ? roomNome(divisao) : painel === "analise" ? t.abaAnalise : t.quemGasta}
                <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                  {p.texto}
                </span>
                {divisao && (
                  <button className="clear" onClick={() => setDivisao(null)}>
                    {t.verCasa}
                  </button>
                )}
              </h2>
              {painel === "analise" ? (
                <Analytics
                  lang={lang}
                  aparelhos={aparelhos}
                  rooms={rooms}
                  dias={dias}
                  periodo={periodo}
                  tarifa={tarifa}
                  faturaKwh={faturaKwh}
                  divisao={divisao}
                  hoje={hoje}
                  onPick={(id) => pick(id)}
                />
              ) : (
                <>
                  <ul className="rank">
                    {(todos || divisao ? lista : lista.slice(0, TOP)).map(({ a, k }) => (
                      <li key={a.id}>
                        <button onClick={() => pick(a.id)}>
                          <span className={`dot ${a.estado}`} />
                          <span className="nm">
                            {a.nome}
                            {!divisao && (
                              <small>
                                {roomNome(a.divisao)} · {pisoNome(lang, pisoDe(a.divisao))}
                              </small>
                            )}
                          </span>
                          <span className="mono">{kwh(k)}</span>
                          <span className="bar">
                            <i style={{ width: `${(k / maxK) * 100}%` }} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!divisao && lista.length > TOP && (
                    <button className="more" onClick={() => setTodos((v) => !v)}>
                      {todos ? t.mostrarMenos : t.verTodos(lista.length)}
                    </button>
                  )}
                  <div className="total">
                    <span>{divisao ? t.totalDivisao : t.soma}</span>
                    <span className="mono">{kwh(somaLista)}</span>
                    {!divisao && periodo === "30d" && (
                      <>
                        <span className="muted">{t.contador}</span>
                        <span className="mono muted">{kwh(faturaKwh)}</span>
                        <span className="muted">{t.semTomada}</span>
                        <span className="mono muted">{kwh(Math.max(0, faturaKwh - somaLista))}</span>
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
