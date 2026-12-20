import { useLayoutEffect, useRef, useState } from "react"
import type { Appliance, Piso, Room } from "./model"
import { estadoDivisao, kwhPeriodo, raio } from "./model"
import { kwh } from "./format"
import { ledPlanta, nomesPlanta } from "./planLabels"

type Props = {
  piso: Piso
  contorno: { x: number; y: number; w: number; h: number }
  /** Contorno real, quando não é um retângulo. */
  poligono?: [number, number][]
  rooms: Room[]
  aparelhos: Appliance[]
  dias: number
  porDivisao: Map<string, number>
  divisao: string | null
  selecionado: string | null
  ariaLabel?: string
  onRoom: (id: string) => void
  onPick: (id: string) => void
}

export const W = 1020
export const H = 1090

function TituloDivisao(props: { room: Room; estado: string | null; escala: number }) {
  const { room: r, estado, escala } = props
  const texto = useRef<SVGTextElement>(null)
  const [larguraReal, setLarguraReal] = useState<number | null>(null)

  useLayoutEffect(() => {
    const medir = () => {
      const w = texto.current?.getComputedTextLength?.()
      if (w) setLarguraReal(w)
    }
    medir()
    void document.fonts?.ready.then(medir)
  }, [r.nome])

  const led = ledPlanta({ x: r.x + 14, larguraNome: larguraReal ?? r.nome.length * 15, escala })
  return (
    <>
      <text ref={texto} className="rn" x={r.x + 14} y={r.y + 32}>
        {r.nome}
      </text>
      {estado && <circle className={`room-led ${estado}`} cx={led.cx} cy={r.y + 23} r={led.r} />}
    </>
  )
}

export function FloorPlan(props: Props) {
  const ariaLabel = props.ariaLabel ?? "Planta da casa"
  const svgRef = useRef<SVGSVGElement>(null)
  const [escala, setEscala] = useState(0.5)
  const { piso, contorno, poligono, dias, porDivisao, divisao, selecionado, onRoom, onPick } = props
  const rooms = props.rooms.filter((r) => r.piso === piso)
  const noPiso = new Set(rooms.map((r) => r.id))
  // Tamanho das bolas à escala da casa toda, para os pisos serem comparáveis.
  const max = Math.max(...props.aparelhos.map((a) => kwhPeriodo(a.diario, dias)), 0.001)
  const aparelhos = props.aparelhos.filter((a) => noPiso.has(a.divisao))
  const consumos = aparelhos.map((a) => kwhPeriodo(a.diario, dias))
  const maxRoom = Math.max(...[...porDivisao.values()], 0.001)
  // Aparelhos no mesmo sítio (placa + exaustor, forno + micro-ondas) ficam lado a lado,
  // com os nomes alternados por cima e por baixo para não se sobreporem.
  const grupos = new Map<string, string[]>()
  for (const a of aparelhos) {
    const k = `${Math.round(a.x / 30)},${Math.round(a.y / 30)}`
    grupos.set(k, [...(grupos.get(k) ?? []), a.id])
  }
  const desvio = (a: Appliance) => {
    const g = grupos.get(`${Math.round(a.x / 30)},${Math.round(a.y / 30)}`)!
    const i = g.indexOf(a.id)
    return { dx: (i - (g.length - 1) / 2) * 40, cima: g.length > 1 && i % 2 === 1 }
  }

  const viewH = piso === "cave" ? contorno.h + 40 : H
  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const medir = () => {
      const m = svg.getScreenCTM()
      if (m && m.a > 0) setEscala(m.a)
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(svg)
    return () => ro.disconnect()
  }, [piso, viewH])

  const nomes = nomesPlanta({
    aparelhos: aparelhos.map((a, i) => ({
      id: a.id,
      nome: a.nome,
      divisao: a.divisao,
      x: a.x,
      y: a.y,
      r: raio(consumos[i], max),
    })),
    rooms: rooms.map((r) => {
      const k = porDivisao.get(r.id) ?? 0
      return { id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, nome: r.nome, consumo: k > 0 ? kwh(k) : undefined }
    }),
    viewW: W,
    viewH,
    contorno,
  })
  const nomeDe = new Map(nomes.map((n) => [n.id, n]))

  return (
    <div className="plan">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${viewH}`} role="img" aria-label={ariaLabel}>
        {poligono ? (
          <polygon className="outline" points={poligono.map((p) => p.join(",")).join(" ")} />
        ) : (
          <rect className="outline" x={contorno.x} y={contorno.y} width={contorno.w} height={contorno.h} />
        )}
        {rooms.map((r) => {
          const k = porDivisao.get(r.id) ?? 0
          const alpha = Math.round((k / maxRoom) * 40)
          const estado = estadoDivisao(props.aparelhos, r.id)
          return (
            <g key={r.id} className={`room${divisao === r.id ? " sel" : ""}`} onClick={() => onRoom(r.id)}>
              <rect
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                style={{ fill: `color-mix(in srgb, var(--heat) ${alpha}%, var(--field))` }}
              >
                <title>{`${r.nome}: ${kwh(k)}`}</title>
              </rect>
              <TituloDivisao room={r} estado={estado} escala={escala} />
              {k > 0 && (
                <text className="rk" x={r.x + 14} y={r.y + 52}>
                  {kwh(k)}
                </text>
              )}
            </g>
          )
        })}
        {aparelhos.map((a, i) => {
          const r = raio(consumos[i], max)
          const { dx } = desvio(a)
          const cx = a.x + dx
          const n = nomeDe.get(a.id)!
          const dim = divisao !== null && a.divisao !== divisao
          return (
            <g
              key={a.id}
              className={`mk ${a.estado}${selecionado === a.id ? " sel" : ""}${dim ? " dim" : ""}`}
              onClick={(e) => {
                e.stopPropagation()
                onPick(a.id)
              }}
              role="button"
              aria-label={a.nome}
            >
              <circle className="ring" cx={cx} cy={a.y} r={r + 5} />
              <circle className="f" cx={cx} cy={a.y} r={r} />
              <text x={n.x} y={n.y} textAnchor={n.anchor} style={n.tam && n.tam < 1 ? { fontSize: 22 * n.tam } : undefined}>
                {n.texto}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
