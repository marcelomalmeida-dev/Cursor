// Tipos e contas do bloco. Sem React, para correr nos testes com node.
import type { Tipo } from "./models"

export type Estado = "ligado" | "espera" | "sem-sinal" | "avariado"

export type Piso = "cave" | "rc" | "andar"

export const PISOS: { id: Piso; nome: string }[] = [
  { id: "cave", nome: "Cave" },
  { id: "rc", nome: "R/C" },
  { id: "andar", nome: "1.º andar" },
]

export type Room = {
  id: string
  nome: string
  piso: Piso
  chao?: "madeira" | "mosaico" | "cimento"
  /** Retângulo na planta, em unidades do viewBox (1020 × 1090, ~98 por metro). */
  x: number
  y: number
  w: number
  h: number
}

export type Appliance = {
  id: string
  nome: string
  divisao: string
  /** Posição do marcador na planta. */
  x: number
  y: number
  /** Potência nominal, W. */
  potencia: number
  /** Potência agora, W (0 quando desligado ou sem sinal). */
  agora: number
  estado: Estado
  /** Modelo 3D e rotação em graus (0 = frente virada para a rua). */
  tipo?: Tipo
  rot?: number
  /** kWh por dia, do mais antigo para hoje. */
  diario: number[]
  ultimaManutencao?: string
  nota?: string
  marca?: string
  modelo?: string
  serie?: string
}

export type Periodo = "hoje" | "7d" | "30d"

export const PERIODO_DIAS: Record<Periodo, number> = { hoje: 1, "7d": 7, "30d": 30 }

export const ESTADO_LABEL: Record<Estado, string> = {
  ligado: "A funcionar",
  espera: "Em espera",
  "sem-sinal": "Sem sinal",
  avariado: "Avariado",
}

/** Soma dos últimos `dias` valores da série (offset 0 = período atual, 1 = o anterior). */
export function kwhPeriodo(diario: number[], dias: number, offset = 0): number {
  const end = diario.length - dias * offset
  const start = Math.max(0, end - dias)
  if (end <= 0) return 0
  let s = 0
  for (let i = start; i < end; i++) s += diario[i] ?? 0
  return s
}

/** Variação relativa; null quando não há base de comparação. */
export function variacao(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null
  return (atual - anterior) / anterior
}

/**
 * Consumo acima do normal: os últimos 3 dias contra os mesmos dias da semana
 * nas 3 semanas antes (o fim de semana não conta como subida). Aparelhos de
 * uso ocasional (algum dia a zero) ficam de fora.
 */
export function consumoAnormal(diario: number[], limite = 0.3): number | null {
  const n = diario.length
  if (n < 24) return null
  let rec = 0
  let esp = 0
  for (let i = n - 3; i < n; i++) {
    const antes = [diario[i - 7], diario[i - 14], diario[i - 21]]
    if (diario[i] === 0 || antes.some((v) => !v)) return null
    rec += diario[i]
    esp += antes.reduce((a, b) => a + b, 0) / antes.length
  }
  const delta = (rec - esp) / esp
  return delta > limite ? delta : null
}

/** Dias seguidos sem consumo, a contar de hoje para trás. */
export function diasParado(diario: number[]): number {
  let n = 0
  for (let i = diario.length - 1; i >= 0 && diario[i] === 0; i--) n++
  return n
}

export type Alerta = { id: string; aparelho: string; texto: string; tom: "bad" | "warn" }

export function alertas(lista: Appliance[]): Alerta[] {
  const out: Alerta[] = []
  for (const a of lista) {
    if (a.estado === "avariado") {
      const parado = diasParado(a.diario)
      out.push({
        id: a.id,
        aparelho: a.nome,
        texto: parado > 0 ? `avariado, sem consumo há ${parado} dias` : "marcado como avariado",
        tom: "bad",
      })
    } else if (a.estado === "sem-sinal") {
      out.push({ id: a.id, aparelho: a.nome, texto: "a tomada não responde", tom: "warn" })
    }
    const anormal = consumoAnormal(a.diario)
    if (anormal !== null && a.estado !== "avariado") {
      out.push({
        id: a.id,
        aparelho: a.nome,
        texto: `consumo ${Math.round(anormal * 100)}% acima do normal nos últimos 3 dias`,
        tom: "warn",
      })
    }
  }
  return out
}

export function porDivisao(lista: Appliance[], dias: number): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of lista) m.set(a.divisao, (m.get(a.divisao) ?? 0) + kwhPeriodo(a.diario, dias))
  return m
}

/** Raio do marcador: proporcional à raiz do consumo, entre min e max. */
export function raio(kwh: number, maxKwh: number, min = 9, max = 22): number {
  if (maxKwh <= 0) return min
  return min + (max - min) * Math.sqrt(Math.max(0, kwh) / maxKwh)
}

export type EstadoDivisao = "avariado" | "sem-sinal"

/** Avaria ganha à falta de sinal. null quando a divisão está normal. */
export function estadoDivisao(lista: Appliance[], divisao: string): EstadoDivisao | null {
  let semSinal = false
  for (const a of lista) {
    if (a.divisao !== divisao) continue
    if (a.estado === "avariado") return "avariado"
    if (a.estado === "sem-sinal") semSinal = true
  }
  return semSinal ? "sem-sinal" : null
}
