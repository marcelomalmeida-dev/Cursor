import { useMemo, useState } from "react"
import { FloorPlan } from "./FloorPlan"
import { House3D, type Vista } from "./House3D"
import { Detail } from "./Detail"
import { euro, kwh, pct, watts } from "./format"
import {
  PISOS,
  ESTADO_LABEL,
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

const PERIODOS: { id: Periodo; label: string; texto: string; anterior: string }[] = [
  { id: "hoje", label: "Hoje", texto: "hoje", anterior: "ontem" },
  { id: "7d", label: "7 dias", texto: "7 dias", anterior: "7 dias antes" },
  { id: "30d", label: "30 dias", texto: "30 dias", anterior: "30 dias antes" },
]

const ESTADOS: Estado[] = ["ligado", "espera", "sem-sinal", "avariado"]

function Delta({ v, anterior }: { v: number | null; anterior: string }) {
  if (v === null) return <span className="cmp">sem comparação</span>
  return (
    <span className="cmp">
      <span className={v > 0.02 ? "up" : v < -0.02 ? "down" : ""}>{pct(v)}</span> vs {anterior}
    </span>
  )
}

const TOP = 8
const tarifaFmt = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 4 })

type Props = {
  theme: "light" | "dark"
  storageKey: string
  /** Estado inicial, usado pela pré-visualização. */
  initial?: { periodo?: Periodo; sel?: string; divisao?: string; piso?: Piso; vista?: Vista; modo?: "3d" | "planta" }
}

export function App({ theme, storageKey, initial }: Props) {
  const { rooms, aparelhos, setEstado, tarifa, faturaKwh } = useCasaData(storageKey)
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

  const p = PERIODOS.find((x) => x.id === periodo)!
  const dias = PERIODO_DIAS[periodo]

  const total = useMemo(() => aparelhos.reduce((s, a) => s + kwhPeriodo(a.diario, dias), 0), [aparelhos, dias])
  const totalAnt = useMemo(() => aparelhos.reduce((s, a) => s + kwhPeriodo(a.diario, dias, 1), 0), [aparelhos, dias])
  const agora = aparelhos.reduce((s, a) => s + (a.estado === "sem-sinal" ? 0 : a.agora), 0)
  const ligados = aparelhos.filter((a) => a.estado === "ligado").length
  const alertas = useMemo(() => calcAlertas(aparelhos), [aparelhos])
  const porDivisao = useMemo(() => calcPorDivisao(aparelhos, dias), [aparelhos, dias])

  const lista = useMemo(
    () =>
      aparelhos
        .filter((a) => divisao === null || a.divisao === divisao)
        .map((a) => ({ a, k: kwhPeriodo(a.diario, dias) }))
        .sort((x, y) => y.k - x.k),
    [aparelhos, divisao, dias],
  )
  const maxK = Math.max(...lista.map((x) => x.k), 0.001)
  const somaLista = lista.reduce((s, x) => s + x.k, 0)
  const atual = sel ? aparelhos.find((a) => a.id === sel) : undefined
  const roomNome = (id: string) => rooms.find((r) => r.id === id)?.nome ?? id
  const pisoNome = (p: Piso) => PISOS.find((x) => x.id === p)?.nome ?? p
  const kwhPiso = (p: Piso) =>
    aparelhos.filter((a) => pisoDe(a.divisao) === p).reduce((s, a) => s + kwhPeriodo(a.diario, dias), 0)

  return (
    <div className="app" data-theme={theme}>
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
          <h1>Casa · energia</h1>
        </div>
        <div className="seg" role="group" aria-label="Período">
          {PERIODOS.map((x) => (
            <button key={x.id} aria-pressed={periodo === x.id} onClick={() => setPeriodo(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="lbl">Consumo, {p.texto}</div>
          <div className="val mono">{kwh(total)}</div>
          <Delta v={variacao(total, totalAnt)} anterior={p.anterior} />
        </div>
        <div className="kpi">
          <div className="lbl">Custo estimado</div>
          <div className="val mono">{euro(total * tarifa)}</div>
          <span className="cmp">tarifa EDP, {tarifaFmt(tarifa)} €/kWh sem IVA</span>
        </div>
        <div className="kpi">
          <div className="lbl">Potência agora</div>
          <div className="val mono">{watts(agora)}</div>
          <span className="cmp">
            {ligados} de {aparelhos.length} aparelhos a funcionar
          </span>
        </div>
      </div>

      {alertas.length > 0 && (
        <div className="watch">
          <span className="t">A controlar</span>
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
                <b>{al.aparelho}</b> {al.texto}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="body">
        <div>
          <div className="view-bar">
            <div className="pisos" role="group" aria-label="Piso">
              {modo === "3d" && (
                <button
                  aria-pressed={vista === "todos"}
                  onClick={() => {
                    setTodosPisos(true)
                    setDivisao(null)
                  }}
                >
                  Casa toda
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
                  {x.nome}
                  <span className="mono">{kwh(kwhPiso(x.id))}</span>
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Vista">
              <button aria-pressed={modo === "3d"} onClick={() => setModo("3d")}>
                3D
              </button>
              <button aria-pressed={modo === "planta"} onClick={() => setModo("planta")}>
                Planta
              </button>
            </div>
          </div>
          {modo === "3d" ? (
            <House3D
              vista={vista}
              theme={theme}
              rooms={rooms}
              contorno={CONTORNO}
              mobilia={MOBILIA}
              portas={PORTAS}
              janelas={JANELAS}
              poligono={POLIGONO}
              alpendre={ALPENDRE}
              aparelhos={aparelhos}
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
              rooms={rooms}
              aparelhos={aparelhos}
              dias={dias}
              porDivisao={porDivisao}
              divisao={divisao}
              selecionado={sel}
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
                {ESTADO_LABEL[e]}
              </span>
            ))}
            <span>{modo === "3d" ? "Cor da divisão = consumo" : "Tamanho = consumo no período · cor da divisão = consumo"}</span>
            {modo === "3d" && <span className="hint">Arrasta para rodar · roda para zoom</span>}
          </div>
        </div>

        <div className="side">
          {atual ? (
            <Detail
              key={atual.id}
              a={atual}
              room={rooms.find((r) => r.id === atual.divisao)}
              pisoNome={pisoNome(pisoDe(atual.divisao))}
              dias={dias}
              periodoLabel={p.texto}
              tarifa={tarifa}
              theme={theme}
              alertas={alertas.filter((x) => x.id === atual.id)}
              onBack={() => setSel(null)}
              onToggleAvaria={() => setEstado(atual.id, atual.estado === "avariado" ? "espera" : "avariado")}
            />
          ) : (
            <>
              <h2>
                {divisao ? roomNome(divisao) : "Quem gasta mais"}
                <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                  {p.texto}
                </span>
                {divisao && (
                  <button className="clear" onClick={() => setDivisao(null)}>
                    Ver a casa toda
                  </button>
                )}
              </h2>
              <ul className="rank">
                {(todos || divisao ? lista : lista.slice(0, TOP)).map(({ a, k }) => (
                  <li key={a.id}>
                    <button onClick={() => pick(a.id)}>
                      <span className={`dot ${a.estado}`} />
                      <span className="nm">
                        {a.nome}
                        {!divisao && <small>{roomNome(a.divisao)} · {pisoNome(pisoDe(a.divisao))}</small>}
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
                <button className="more" onClick={() => setTodos((t) => !t)}>
                  {todos ? "Mostrar menos" : `Ver todos (${lista.length})`}
                </button>
              )}
              <div className="total">
                <span>{divisao ? "Total da divisão" : "Soma dos aparelhos"}</span>
                <span className="mono">{kwh(somaLista)}</span>
                {!divisao && periodo === "30d" && (
                  <>
                    <span className="muted">Contador, novembro</span>
                    <span className="mono muted">{kwh(faturaKwh)}</span>
                    <span className="muted">Sem tomada medida</span>
                    <span className="mono muted">{kwh(Math.max(0, faturaKwh - somaLista))}</span>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
