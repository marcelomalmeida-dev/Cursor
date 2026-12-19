// Dados de exemplo. Aparelhos e valores típicos (ainda não são os da casa), gerados de forma
// determinística (a mesma casa em cada abertura). Substituir por leituras reais.
import type { Appliance, Estado, Piso, Room } from "./model"

export const TARIFA_EXEMPLO = 0.1658 // €/kWh, simples, valor de exemplo
export const FATURA_EXEMPLO_KWH = 352 // último mês, valor de exemplo
export const DIAS_SERIE = 60

// Planta traçada a partir das plantas do projeto (escala 1/100, ~98 unidades
// por metro). Origem no canto de trás à esquerda; em baixo fica a rua.
function room(id: string, nome: string, piso: Piso, x1: number, y1: number, x2: number, y2: number): Room {
  return { id, nome, piso, x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

export const ROOMS: Room[] = [
  room("arrumos", "Arrumos", "cave", 48, 47, 700, 600),
  room("cave-esc", "Escadas", "cave", 725, 47, 970, 460),
  room("cave-wc", "WC", "cave", 725, 470, 970, 600),
  room("cozinha", "Cozinha e copa", "rc", 48, 47, 425, 598),
  room("despensa", "Despensa", "rc", 432, 47, 700, 250),
  room("rc-wc", "WC", "rc", 432, 260, 700, 470),
  room("rc-esc", "Escadas", "rc", 725, 47, 970, 470),
  room("rc-circ", "Circulação", "rc", 432, 480, 970, 610),
  room("sala", "Sala", "rc", 175, 620, 765, 1045),
  room("hall", "Hall", "rc", 780, 620, 970, 1045),
  room("quarto1", "Quarto 1", "andar", 46, 47, 421, 598),
  room("banho", "Quarto de banho", "andar", 436, 47, 699, 465),
  room("andar-esc", "Escadas", "andar", 724, 47, 967, 465),
  room("andar-circ", "Circulação", "andar", 429, 480, 967, 607),
  room("quarto2", "Quarto 2", "andar", 174, 622, 564, 1042),
  room("quarto3", "Quarto 3", "andar", 579, 622, 967, 1042),
]

/** Contorno exterior de cada piso (a cave só ocupa a parte de trás). */
export const CONTORNO: Record<Piso, { x: number; y: number; w: number; h: number }> = {
  cave: { x: 18, y: 18, w: 982, h: 612 },
  rc: { x: 18, y: 18, w: 982, h: 1057 },
  andar: { x: 18, y: 18, w: 982, h: 1057 },
}

type Spec = {
  id: string
  nome: string
  divisao: string
  x: number
  y: number
  potencia: number
  /** kWh num dia de uso. */
  kwhDia: number
  /** Probabilidade de uso num dia (1 = todos os dias). */
  uso: number
  /** Variação diária, ± fração (por defeito 0.25). */
  ruido?: number
  /** Multiplicador ao fim de semana. */
  fds?: number
  estado: Estado
  agora: number
  ultimaManutencao?: string
  nota?: string
  /** Últimos n dias a zero (avaria). */
  paradoDias?: number
  /** Multiplicador nos últimos 4 dias (anomalia). */
  subida?: number
}

const SPECS: Spec[] = [
  // Cave
  { id: "termo", nome: "Termoacumulador", divisao: "arrumos", x: 610, y: 130, potencia: 2000, kwhDia: 3.1, uso: 1, fds: 1.2, estado: "ligado", agora: 2000, ultimaManutencao: "2024-11-02", nota: "Ânodo por verificar." },
  { id: "arca", nome: "Arca congeladora", divisao: "arrumos", x: 180, y: 140, potencia: 120, kwhDia: 0.8, uso: 1, ruido: 0.08, estado: "ligado", agora: 85 },
  // Cozinha e copa
  { id: "placa", nome: "Placa de indução", divisao: "cozinha", x: 110, y: 170, potencia: 7200, kwhDia: 1.3, uso: 0.9, fds: 1.4, estado: "espera", agora: 2 },
  { id: "loica", nome: "Máquina da loiça", divisao: "cozinha", x: 250, y: 150, potencia: 1900, kwhDia: 0.95, uso: 0.75, estado: "ligado", agora: 1840 },
  { id: "frigorifico", nome: "Frigorífico", divisao: "cozinha", x: 370, y: 160, potencia: 150, kwhDia: 1.05, uso: 1, ruido: 0.08, estado: "ligado", agora: 96, subida: 1.55, ultimaManutencao: "2025-03-10", nota: "Vedante da porta com 9 anos." },
  { id: "forno", nome: "Forno", divisao: "cozinha", x: 110, y: 330, potencia: 3400, kwhDia: 1.1, uso: 0.35, fds: 1.8, estado: "espera", agora: 1 },
  { id: "microondas", nome: "Micro-ondas", divisao: "cozinha", x: 350, y: 420, potencia: 1200, kwhDia: 0.12, uso: 0.95, estado: "espera", agora: 3 },
  // Despensa
  { id: "roupa", nome: "Máquina de lavar roupa", divisao: "despensa", x: 566, y: 105, potencia: 2100, kwhDia: 0.85, uso: 0.45, fds: 1.6, estado: "espera", agora: 0.5 },
  { id: "secar", nome: "Máquina de secar", divisao: "despensa", x: 566, y: 185, potencia: 2500, kwhDia: 2.2, uso: 0.4, fds: 1.6, estado: "avariado", agora: 0, paradoDias: 6, nota: "Não aquece. Técnico marcado." },
  // Sala e hall
  { id: "ac-sala", nome: "Ar condicionado", divisao: "sala", x: 330, y: 690, potencia: 2600, kwhDia: 2.4, uso: 0.85, fds: 1.5, estado: "espera", agora: 4, ultimaManutencao: "2026-05-20" },
  { id: "tv", nome: "Televisão", divisao: "sala", x: 600, y: 700, potencia: 140, kwhDia: 0.42, uso: 0.95, ruido: 0.15, fds: 1.6, estado: "espera", agora: 0.4 },
  { id: "router", nome: "Router e box", divisao: "hall", x: 875, y: 760, potencia: 25, kwhDia: 0.38, uso: 1, estado: "ligado", agora: 17 },
  // 1.º andar
  { id: "ac-quarto", nome: "Ar condicionado", divisao: "quarto1", x: 235, y: 200, potencia: 1800, kwhDia: 1.2, uso: 0.8, estado: "espera", agora: 3, ultimaManutencao: "2026-05-20" },
  { id: "toalheiro", nome: "Toalheiro elétrico", divisao: "banho", x: 600, y: 300, potencia: 300, kwhDia: 0.6, uso: 0.9, estado: "ligado", agora: 290 },
  { id: "secador", nome: "Secador de cabelo", divisao: "banho", x: 520, y: 170, potencia: 2000, kwhDia: 0.1, uso: 0.6, estado: "espera", agora: 0 },
  { id: "aquecedor", nome: "Aquecedor a óleo", divisao: "quarto2", x: 370, y: 760, potencia: 1500, kwhDia: 1.6, uso: 0.9, estado: "ligado", agora: 1500 },
  { id: "presenca", nome: "Luz de presença", divisao: "quarto2", x: 260, y: 940, potencia: 3, kwhDia: 0.03, uso: 1, estado: "ligado", agora: 3 },
  { id: "pc", nome: "Computador", divisao: "quarto3", x: 690, y: 760, potencia: 450, kwhDia: 0.95, uso: 0.75, fds: 0.3, estado: "ligado", agora: 112 },
  { id: "monitor", nome: "Monitor", divisao: "quarto3", x: 830, y: 760, potencia: 60, kwhDia: 0.3, uso: 0.75, fds: 0.3, estado: "ligado", agora: 38 },
  { id: "impressora", nome: "Impressora", divisao: "quarto3", x: 830, y: 940, potencia: 30, kwhDia: 0.03, uso: 0.3, estado: "sem-sinal", agora: 0 },
]

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function rng(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function serie(s: Spec, hoje: Date): number[] {
  const r = rng(hash(s.id))
  const out: number[] = []
  for (let i = DIAS_SERIE - 1; i >= 0; i--) {
    const d = new Date(hoje)
    d.setDate(d.getDate() - i)
    const fds = d.getDay() === 0 || d.getDay() === 6
    const ruido = s.ruido ?? 0.25
    // O dia antes de uma avaria teve uso, para a paragem começar numa data clara.
    const usado = r() < s.uso || i === s.paradoDias
    let v = usado ? s.kwhDia * (1 - ruido + r() * 2 * ruido) * (fds ? (s.fds ?? 1) : 1) : 0
    if (s.paradoDias && i < s.paradoDias) v = 0
    if (s.subida && i < 4) v *= s.subida
    out.push(Math.round(v * 100) / 100)
  }
  return out
}

export function sampleAppliances(hoje = new Date()): Appliance[] {
  return SPECS.map((s) => ({
    id: s.id,
    nome: s.nome,
    divisao: s.divisao,
    x: s.x,
    y: s.y,
    potencia: s.potencia,
    agora: s.agora,
    estado: s.estado,
    diario: serie(s, hoje),
    ultimaManutencao: s.ultimaManutencao,
    nota: s.nota,
  }))
}
