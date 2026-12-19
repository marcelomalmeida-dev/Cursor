// Dados de exemplo. Valores típicos de um T2 com escritório, gerados de forma
// determinística (a mesma casa em cada abertura). Substituir por leituras reais.
import type { Appliance, Estado, Room } from "./model"

export const TARIFA_EXEMPLO = 0.1658 // €/kWh, simples, valor de exemplo
export const FATURA_EXEMPLO_KWH = 352 // último mês, valor de exemplo
export const DIAS_SERIE = 60

export const ROOMS: Room[] = [
  { id: "sala", nome: "Sala", x: 0, y: 0, w: 430, h: 340 },
  { id: "cozinha", nome: "Cozinha", x: 430, y: 0, w: 320, h: 220 },
  { id: "lavandaria", nome: "Lavandaria", x: 750, y: 0, w: 250, h: 220 },
  { id: "corredor", nome: "Corredor", x: 430, y: 220, w: 570, h: 90 },
  { id: "quarto", nome: "Quarto", x: 0, y: 340, w: 430, h: 280 },
  { id: "wc", nome: "Casa de banho", x: 430, y: 310, w: 170, h: 310 },
  { id: "escritorio", nome: "Escritório", x: 600, y: 310, w: 180, h: 310 },
  { id: "quarto2", nome: "Quarto 2", x: 780, y: 310, w: 220, h: 310 },
]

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
  // Cozinha
  { id: "frigorifico", nome: "Frigorífico", divisao: "cozinha", x: 490, y: 100, potencia: 150, kwhDia: 1.05, uso: 1, ruido: 0.08, estado: "ligado", agora: 96, subida: 1.55, ultimaManutencao: "2025-03-10", nota: "Vedante da porta com 9 anos." },
  { id: "placa", nome: "Placa de indução", divisao: "cozinha", x: 560, y: 45, potencia: 7200, kwhDia: 1.3, uso: 0.9, fds: 1.4, estado: "espera", agora: 2 },
  { id: "forno", nome: "Forno", divisao: "cozinha", x: 650, y: 45, potencia: 3400, kwhDia: 1.1, uso: 0.35, fds: 1.8, estado: "espera", agora: 1 },
  { id: "loica", nome: "Máquina da loiça", divisao: "cozinha", x: 655, y: 150, potencia: 1900, kwhDia: 0.95, uso: 0.75, estado: "ligado", agora: 1840 },
  { id: "microondas", nome: "Micro-ondas", divisao: "cozinha", x: 560, y: 170, potencia: 1200, kwhDia: 0.12, uso: 0.95, estado: "espera", agora: 3 },
  // Lavandaria
  { id: "termo", nome: "Termoacumulador", divisao: "lavandaria", x: 950, y: 55, potencia: 2000, kwhDia: 3.1, uso: 1, fds: 1.2, estado: "ligado", agora: 2000, ultimaManutencao: "2024-11-02", nota: "Ânodo por verificar." },
  { id: "roupa", nome: "Máquina de lavar roupa", divisao: "lavandaria", x: 810, y: 115, potencia: 2100, kwhDia: 0.85, uso: 0.45, fds: 1.6, estado: "espera", agora: 0.5 },
  { id: "secar", nome: "Máquina de secar", divisao: "lavandaria", x: 915, y: 170, potencia: 2500, kwhDia: 2.2, uso: 0.4, fds: 1.6, estado: "avariado", agora: 0, paradoDias: 6, nota: "Não aquece. Técnico marcado." },
  // Sala
  { id: "ac-sala", nome: "Ar condicionado", divisao: "sala", x: 215, y: 30, potencia: 2600, kwhDia: 2.4, uso: 0.85, fds: 1.5, estado: "espera", agora: 4, ultimaManutencao: "2026-05-20" },
  { id: "tv", nome: "Televisão", divisao: "sala", x: 120, y: 290, potencia: 140, kwhDia: 0.42, uso: 0.95, ruido: 0.15, fds: 1.6, estado: "espera", agora: 0.4 },
  { id: "router", nome: "Router e box", divisao: "sala", x: 330, y: 290, potencia: 25, kwhDia: 0.38, uso: 1, estado: "ligado", agora: 17 },
  // Quarto
  { id: "ac-quarto", nome: "Ar condicionado", divisao: "quarto", x: 215, y: 375, potencia: 1800, kwhDia: 1.2, uso: 0.8, estado: "espera", agora: 3, ultimaManutencao: "2026-05-20" },
  // Casa de banho
  { id: "toalheiro", nome: "Toalheiro elétrico", divisao: "wc", x: 515, y: 400, potencia: 300, kwhDia: 0.6, uso: 0.9, estado: "ligado", agora: 290 },
  { id: "secador", nome: "Secador de cabelo", divisao: "wc", x: 515, y: 540, potencia: 2000, kwhDia: 0.1, uso: 0.6, estado: "espera", agora: 0 },
  // Escritório
  { id: "pc", nome: "Computador", divisao: "escritorio", x: 650, y: 400, potencia: 450, kwhDia: 0.95, uso: 0.75, fds: 0.3, estado: "ligado", agora: 112 },
  { id: "monitor", nome: "Monitor", divisao: "escritorio", x: 735, y: 400, potencia: 60, kwhDia: 0.3, uso: 0.75, fds: 0.3, estado: "ligado", agora: 38 },
  { id: "impressora", nome: "Impressora", divisao: "escritorio", x: 690, y: 560, potencia: 30, kwhDia: 0.03, uso: 0.3, estado: "sem-sinal", agora: 0 },
  // Quarto 2
  { id: "aquecedor", nome: "Aquecedor a óleo", divisao: "quarto2", x: 890, y: 380, potencia: 1500, kwhDia: 1.6, uso: 0.9, estado: "ligado", agora: 1500 },
  { id: "presenca", nome: "Luz de presença", divisao: "quarto2", x: 950, y: 560, potencia: 3, kwhDia: 0.03, uso: 1, estado: "ligado", agora: 3 },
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
