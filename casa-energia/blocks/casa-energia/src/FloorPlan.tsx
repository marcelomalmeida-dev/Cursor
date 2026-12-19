import type { Appliance, Room } from "./model"
import { kwhPeriodo, raio } from "./model"
import { kwh } from "./format"

type Props = {
  rooms: Room[]
  aparelhos: Appliance[]
  dias: number
  porDivisao: Map<string, number>
  divisao: string | null
  selecionado: string | null
  onRoom: (id: string) => void
  onPick: (id: string) => void
}

export const W = 1000
export const H = 620

export function FloorPlan({ rooms, aparelhos, dias, porDivisao, divisao, selecionado, onRoom, onPick }: Props) {
  const consumos = aparelhos.map((a) => kwhPeriodo(a.diario, dias))
  const max = Math.max(...consumos, 0.001)
  const maxRoom = Math.max(...porDivisao.values(), 0.001)

  return (
    <div className="plan">
      <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} role="img" aria-label="Planta da casa">
        {rooms.map((r) => {
          const k = porDivisao.get(r.id) ?? 0
          const alpha = Math.round((k / maxRoom) * 16)
          return (
            <g key={r.id} className={`room${divisao === r.id ? " sel" : ""}`} onClick={() => onRoom(r.id)}>
              <rect
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                style={{ fill: `color-mix(in srgb, var(--heat) ${alpha}%, var(--bg))` }}
              >
                <title>{`${r.nome}: ${kwh(k)}`}</title>
              </rect>
              <text className="rn" x={r.x + 14} y={r.y + 26}>
                {r.nome}
              </text>
              {k > 0 && (
                <text className="rk" x={r.x + 14} y={r.y + 44}>
                  {kwh(k)}
                </text>
              )}
            </g>
          )
        })}
        {aparelhos.map((a, i) => {
          const r = raio(consumos[i], max)
          const below = a.y < H - 80
          const anchor = a.x > W - 70 ? "end" : a.x < 70 ? "start" : "middle"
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
              <circle className="ring" cx={a.x} cy={a.y} r={r + 5} />
              <circle className="f" cx={a.x} cy={a.y} r={r} />
              <text x={a.x} y={below ? a.y + r + 15 : a.y - r - 7} textAnchor={anchor}>
                {a.nome}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
