// Os aparelhos são os da casa (lista do Marcelo, 19 dez 2026);
// os consumos e estados são valores típicos, gerados de forma
// determinística (a mesma casa em cada abertura). Substituir por leituras reais.
import type { Appliance, Estado, Piso, Room } from "./model"
import type { Movel, Tipo } from "./models"

// Tarifa real: EDP, simples 6,9 kVA, energia a partir de 1 jan 2027, sem IVA
// (até 31 dez 2026 é 0,1337 com o desconto).
export const TARIFA_EXEMPLO = 0.1622
// Última leitura real do contador: novembro de 2026, 12,4 kWh/dia em média.
export const FATURA_EXEMPLO_KWH = 372
export const DIAS_SERIE = 60

// Planta traçada a partir das plantas do projeto (escala 1/100, ~98 unidades
// por metro). Origem no canto de trás à esquerda; em baixo fica a rua.
function room(id: string, nome: string, piso: Piso, x1: number, y1: number, x2: number, y2: number): Room {
  const chao = piso === "cave" ? "cimento" : /wc|banho|esc/.test(id) ? "mosaico" : "madeira"
  return { id, nome, piso, chao, x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

export const ROOMS: Room[] = [
  room("arrumos", "Arrumos", "cave", 48, 47, 700, 600),
  room("cave-esc", "Escadas", "cave", 725, 47, 970, 460),
  room("cave-wc", "Zona técnica", "cave", 725, 470, 970, 600),
  room("cozinha", "Cozinha e copa", "rc", 48, 47, 425, 598),
  room("despensa", "Despensa", "rc", 432, 47, 700, 250),
  room("rc-wc", "WC", "rc", 432, 260, 700, 470),
  room("rc-esc", "Escadas", "rc", 725, 47, 970, 470),
  room("rc-circ", "Circulação", "rc", 432, 480, 970, 610),
  room("sala", "Sala", "rc", 175, 620, 765, 1045),
  room("hall", "Hall", "rc", 780, 620, 970, 1045),
  room("quarto1", "Quarto principal", "andar", 46, 47, 421, 598),
  room("banho", "Quarto de banho", "andar", 436, 47, 699, 465),
  room("andar-esc", "Escadas", "andar", 724, 47, 967, 465),
  room("andar-circ", "Circulação", "andar", 429, 480, 967, 607),
  room("quarto2", "Escritório", "andar", 174, 622, 564, 1042),
  room("quarto3", "Quarto da Lídia", "andar", 579, 622, 967, 1042),
]

/** Contorno exterior de cada piso (a cave só ocupa a parte de trás). */
export const CONTORNO: Record<Piso, { x: number; y: number; w: number; h: number }> = {
  cave: { x: 18, y: 18, w: 982, h: 612 },
  rc: { x: 18, y: 18, w: 982, h: 1057 },
  andar: { x: 18, y: 18, w: 982, h: 1057 },
}

type Spec = {
  tipo: Tipo
  rot: number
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
  marca?: string
  modelo?: string
  serie?: string
  /** Últimos n dias a zero (avaria). */
  paradoDias?: number
  /** Multiplicador nos últimos 4 dias (anomalia). */
  subida?: number
}

// Consumos calibrados com as faturas (cerca de 11 kWh/dia). kwhDia = kWh num dia
// em que o aparelho é usado; uso = probabilidade de ser usado.
const SPECS: Spec[] = [
  // Cozinha e copa: bancada em L (parede esquerda e parede de trás)
  { id: "placa", tipo: "placa", rot: 90, nome: "Placa", divisao: "cozinha", x: 78, y: 137, potencia: 7400, kwhDia: 0.9, uso: 0.85, fds: 1.4, estado: "espera", agora: 1, marca: "Bosch", modelo: "DIE645FB1E", nota: "Indução." },
  { id: "exaustor", tipo: "exaustor", rot: 90, nome: "Exaustor", divisao: "cozinha", x: 78, y: 137, potencia: 270, kwhDia: 0.07, uso: 0.8, fds: 1.4, estado: "espera", agora: 0.4, marca: "Bosch", modelo: "DHL885C" },
  { id: "forno", tipo: "forno", rot: 90, nome: "Forno", divisao: "cozinha", x: 78, y: 255, potencia: 3600, kwhDia: 0.9, uso: 0.3, fds: 1.8, estado: "espera", agora: 1, marca: "Bosch", modelo: "HBA74S360E", nota: "Cerca de 0,9 kWh por cozinhado." },
  { id: "microondas", tipo: "microondas", rot: 90, nome: "Micro-ondas", divisao: "cozinha", x: 78, y: 255, potencia: 1270, kwhDia: 0.08, uso: 0.9, estado: "espera", agora: 2, marca: "Bosch", modelo: "HMT75M664" },
  { id: "loica", tipo: "loica", rot: 0, nome: "Máquina da loiça", divisao: "cozinha", x: 288, y: 77, potencia: 2400, kwhDia: 0.92, uso: 0.7, estado: "ligado", agora: 2100, marca: "Bosch", modelo: "SMV2ITX18E", nota: "Cerca de 0,9 kWh por lavagem." },
  { id: "frigorifico", tipo: "frigorifico", rot: 90, nome: "Frigorífico", divisao: "cozinha", x: 78, y: 315, potencia: 90, kwhDia: 0.62, uso: 1, ruido: 0.08, estado: "ligado", agora: 72, subida: 1.55, marca: "Bosch", modelo: "KIN86AF30F", nota: "Combinado integrável A++, cerca de 225 kWh/ano." },
  { id: "tv-cozinha", tipo: "tv", rot: -90, nome: "TV", divisao: "cozinha", x: 405, y: 330, potencia: 65, kwhDia: 0.14, uso: 0.9, ruido: 0.15, estado: "espera", agora: 0.5, marca: "LG", modelo: "43LJ594V-ZA", serie: "712MABTAM949" },
  // Despensa
  { id: "roupa", tipo: "roupa", rot: -90, nome: "Máquina de lavar roupa", divisao: "despensa", x: 670, y: 168, potencia: 2100, kwhDia: 0.65, uso: 0.5, fds: 1.6, estado: "espera", agora: 1, marca: "LG", modelo: "FH4U2VFN3", serie: "807PNCY1F275" },
  { id: "secar", tipo: "secar", rot: -90, nome: "Máquina de secar roupa", divisao: "despensa", x: 670, y: 105, potencia: 900, kwhDia: 1.6, uso: 0.35, fds: 1.6, estado: "espera", agora: 1, marca: "Beko", modelo: "BM3T38230WB", serie: "26-201038-05", nota: "Bomba de calor 8 kg." },
  // Sala
  { id: "ac-sala", tipo: "ac", rot: 0, nome: "Ar condicionado", divisao: "sala", x: 515, y: 632, potencia: 2500, kwhDia: 1.9, uso: 0.8, fds: 1.5, estado: "espera", agora: 4 },
  { id: "tv-sala", tipo: "tv", rot: -90, nome: "TV", divisao: "sala", x: 745, y: 705, potencia: 100, kwhDia: 0.4, uso: 0.95, ruido: 0.15, fds: 1.6, estado: "ligado", agora: 95, marca: "LG", modelo: "49UK6200PLA", serie: "901MAWLC0161" },
  { id: "ps4", tipo: "consola", rot: 0, nome: "PS4", divisao: "sala", x: 680, y: 645, potencia: 110, kwhDia: 0.2, uso: 0.45, fds: 2, estado: "sem-sinal", agora: 0, marca: "Sony", modelo: "PS4", nota: "Cerca de 7 anos." },
  // 1.º andar
  { id: "ac-principal", tipo: "ac", rot: -90, nome: "Ar condicionado", divisao: "quarto1", x: 410, y: 543, potencia: 2500, kwhDia: 1.0, uso: 0.7, estado: "ligado", agora: 620 },
  { id: "tv-principal", tipo: "tv", rot: 90, nome: "TV", divisao: "quarto1", x: 66, y: 330, potencia: 55, kwhDia: 0.08, uso: 0.7, ruido: 0.15, estado: "espera", agora: 0.5, marca: "Sharp", modelo: "LC-40CFG6452E" },
  { id: "ac-quarto", tipo: "ac", rot: 0, nome: "Ar condicionado", divisao: "quarto3", x: 642, y: 634, potencia: 2500, kwhDia: 1.0, uso: 0.6, estado: "espera", agora: 3 },
  { id: "ac-escritorio", tipo: "ac", rot: 0, nome: "Ar condicionado", divisao: "quarto2", x: 500, y: 634, potencia: 2500, kwhDia: 1.4, uso: 0.75, fds: 0.3, estado: "ligado", agora: 540 },
  { id: "bomba-calor", tipo: "bomba-calor", rot: -90, nome: "Bomba de calor (AQS)", divisao: "cave-wc", x: 930, y: 522, potencia: 650, kwhDia: 2.0, uso: 1, ruido: 0.1, estado: "ligado", agora: 520, marca: "Insuatherm", modelo: "AquaOne 300L", nota: "COP 2,98; no inverno rende menos." },
  { id: "bomba-agua", tipo: "bomba-agua", rot: 180, nome: "Bomba de água", divisao: "cave-wc", x: 845, y: 572, potencia: 750, kwhDia: 0.35, uso: 1, ruido: 0.15, estado: "espera", agora: 2, marca: "Alanol", modelo: "VN 5/6 (submersível)", nota: "Autoclave de 200 L." },
  { id: "monitor", tipo: "monitor", rot: 90, nome: "Monitor", divisao: "quarto2", x: 195, y: 760, potencia: 28, kwhDia: 0.22, uso: 0.7, fds: 0.3, ruido: 0.15, estado: "ligado", agora: 24, marca: "Samsung" },
  { id: "frigo-escritorio", tipo: "frigobar", rot: -90, nome: "Frigorífico", divisao: "quarto2", x: 540, y: 1005, potencia: 60, kwhDia: 0.3, uso: 1, ruido: 0.08, estado: "ligado", agora: 45 },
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

/** Mobília de contexto (não é medida), por piso. */
export const MOBILIA: Record<Piso, Movel[]> = {
  cave: [
    // Planta: um lanço reto encostado à parede nascente, patamar a norte
    { tipo: "escada", x: 915, y: 300, len: 3.0, larg: 1.0, reto: true },
    // As duas estantes ficam na parede em frente ao portão
    { tipo: "estante", x: 200, y: 581, rot: 180, len: 2.4 },
    { tipo: "estante", x: 480, y: 581, rot: 180, len: 2.4 },
    { tipo: "estante", x: 68, y: 400, rot: 90, len: 2.0 },
  ],
  rc: [
    // Cozinha: L antracite (parede esquerda + parede de trás), colunas no fim
    { tipo: "bancada", x: 78, y: 77, rot: 90, len: 0.6 },
    { tipo: "bancada", x: 78, y: 196, rot: 90, len: 0.6 },
    { tipo: "superiores", x: 78, y: 137, rot: 90, len: 1.8 },
    { tipo: "bancada", x: 138, y: 77, len: 0.6 },
    { tipo: "lava-loica", x: 213, y: 77, len: 0.9 },
    { tipo: "painel", x: 423, y: 330, rot: -90, len: 1.8 },
    { tipo: "mesa", x: 215, y: 480 },
    // Despensa: estante de madeira na parede da direita
    { tipo: "estante", x: 555, y: 228, rot: 180, len: 1.5 },
    { tipo: "escada", x: 848, y: 275, len: 2.3, larg: 2.4 },
    // WC do r/c, pelas fotos tiradas da porta: duche no canto noroeste atrás de um murete,
    // com a porta de vidro virada a nascente; móvel do lavatório na parede poente junto à porta;
    // radiador e tijolo de vidro na parede do fundo; bidé e sanita na parede nascente
    { tipo: "duche", x: 486, y: 314, rot: 90 },
    { tipo: "murete", x: 486, y: 366, rot: 90, len: 1.0 },
    { tipo: "lavatorio", x: 462, y: 420, rot: 90, len: 0.9 },
    { tipo: "bide", x: 672, y: 330, rot: -90 },
    { tipo: "sanita", x: 670, y: 417, rot: -90 },
    // Sala: lareira, canto da TV com parede escura, sofá em L de costas para a janela (sem mesa)
    { tipo: "lareira", x: 390, y: 643 },
    { tipo: "painel", x: 702, y: 622, len: 1.25 },
    { tipo: "painel", x: 763, y: 700, rot: -90, len: 1.6 },
    { tipo: "sofa-l", x: 380, y: 990, rot: 180, len: 3.4 },
    { tipo: "cortina", x: 470, y: 1040, len: 5.8 },
  ],
  andar: [
    // Quarto principal: roupeiro de parede a parede na parede da esquerda, com a TV num nicho
    { tipo: "roupeiro", x: 76, y: 374, rot: 90, len: 4.48, nicho: 0.17 },
    { tipo: "cama", x: 323, y: 357, rot: -90 },
    // Quarto de banho do andar, como na planta: banheira normal no nicho, encostada à parede poente, base de duche encostada à parede das escadas, no canto norte, parede fina e lavatório do outro lado, bidé e sanita
    { tipo: "banheira", x: 476, y: 128, rot: 90, len: 1.55, larg: 0.75 },
    { tipo: "duche", x: 657, y: 90, len: 0.85 },
    // Parede fina entre o nicho (banheira + duche) e o resto, com o lavatório do lado de fora
    { tipo: "murete", x: 515, y: 220, rot: 90, len: 1.56, larg: 0.1 },
    { tipo: "lavatorio", x: 515, y: 247, len: 1.0 },
    { tipo: "bide", x: 672, y: 350, rot: -90 },
    { tipo: "sanita", x: 670, y: 432, rot: -90 },
    // Escritório: secretária em L no canto noroeste, estante baixa
    { tipo: "tampo", x: 209, y: 714, rot: 90, len: 1.8 },
    { tipo: "tampo", x: 330, y: 657, len: 1.7 },
    { tipo: "estante", x: 542, y: 800, rot: -90, len: 0.9 },
    // Quarto da Lídia: roupeiro ao lado da porta, cama de solteiro com gavetas, mesa de brincar
    { tipo: "roupeiro", x: 805, y: 652, len: 2.1 },
    { tipo: "cama", x: 919, y: 900, rot: 0, len: 0.95 },
    { tipo: "tampo", x: 614, y: 820, rot: 90, len: 1.4, cor: "branco" },
    // Escadas em U (lanço de subida a nascente, de descida a poente)
    { tipo: "escada", x: 846, y: 258, len: 2.1, larg: 2.45, sobe: false },
  ],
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
    tipo: s.tipo,
    rot: s.rot,
    diario: serie(s, hoje),
    ultimaManutencao: s.ultimaManutencao,
    nota: s.nota,
    marca: s.marca,
    modelo: s.modelo,
    serie: s.serie,
  }))
}

// ---------- Estrutura: contorno real, alpendre e portas ----------

export type Porta = {
  /** Centro da porta, em unidades da planta. */
  x: number
  y: number
  /** Largura do vão. */
  w: number
  /** Parede onde está: horizontal (h) ou vertical (v). */
  eixo: "h" | "v"
  /** Sem folha: só um vão aberto. */
  vao?: boolean
  /** Lado para onde abre a folha (1 = +y/+x, -1 = -y/-x). */
  abre?: 1 | -1
  /** Portão seccionado (de garagem), fechado, à altura da parede. */
  portao?: boolean
}

/** Contorno exterior quando não é um retângulo (r/c e andar: falta o canto do alpendre). */
export type Janela = {
  x: number
  y: number
  w: number
  eixo: "h" | "v"
  /** Altura do peitoril, em metros (0 = porta de vidro até ao chão). */
  peitoril: number
}

/** Janelas traçadas das plantas. */
export const JANELAS: Record<Piso, Janela[]> = {
  cave: [
    { x: 845, y: 18, w: 80, eixo: "h", peitoril: 1.0 },
    { x: 18, y: 219, w: 150, eixo: "v", peitoril: 0.9 },
    { x: 18, y: 459, w: 150, eixo: "v", peitoril: 0.9 },
  ],
  rc: [
    { x: 213, y: 30, w: 100, eixo: "h", peitoril: 1.0 },
    { x: 573, y: 30, w: 100, eixo: "h", peitoril: 1.0 },
    { x: 30, y: 460, w: 150, eixo: "v", peitoril: 0.9 },
    { x: 168, y: 837, w: 140, eixo: "v", peitoril: 0 },
    { x: 370, y: 1060, w: 145, eixo: "h", peitoril: 0 },
    { x: 647, y: 1060, w: 120, eixo: "h", peitoril: 0 },
  ],
  andar: [
    { x: 239, y: 30, w: 150, eixo: "h", peitoril: 0 },
    { x: 571, y: 30, w: 100, eixo: "h", peitoril: 1.1 },
    { x: 846, y: 30, w: 80, eixo: "h", peitoril: 1.1 },
    { x: 369, y: 1060, w: 150, eixo: "h", peitoril: 0 },
    { x: 780, y: 1060, w: 148, eixo: "h", peitoril: 0 },
  ],
}

export const POLIGONO: Partial<Record<Piso, [number, number][]>> = {
  rc: [[18, 18], [1000, 18], [1000, 1075], [163, 1075], [163, 610], [18, 610]],
  andar: [[18, 18], [1000, 18], [1000, 1075], [163, 1075], [163, 610], [18, 610]],
}

/** Alpendre exterior coberto (pavimento e pilares), só no r/c. */
export const ALPENDRE: Partial<Record<Piso, { areas: { x: number; y: number; w: number; h: number }[]; pilares: [number, number][] }>> = {
  rc: {
    areas: [
      { x: 18, y: 610, w: 145, h: 465 },
      { x: 18, y: 1075, w: 982, h: 122 },
    ],
    pilares: [[34, 1182], [507, 1182]],
  },
}

/** Portas traçadas das plantas. */
export const PORTAS: Record<Piso, Porta[]> = {
  cave: [
    // O vão grande a norte é o portão (para o pátio), não uma janela
    { x: 226, y: 18, w: 247, eixo: "h", vao: true, portao: true },
    { x: 712, y: 410, w: 77, eixo: "v", abre: 1 },
    { x: 712, y: 514, w: 70, eixo: "v", abre: 1 },
  ],
  rc: [
    { x: 363, y: 32, w: 90, eixo: "h", abre: 1 },
    { x: 428, y: 95, w: 80, eixo: "v", abre: 1 },
    { x: 428, y: 545, w: 85, eixo: "v", abre: -1 },
    { x: 575, y: 475, w: 75, eixo: "h", abre: -1 },
    { x: 780, y: 475, w: 75, eixo: "h", abre: -1 },
    { x: 516, y: 615, w: 72, eixo: "h", abre: 1 },
    { x: 875, y: 615, w: 150, eixo: "h", vao: true },
    { x: 772, y: 850, w: 100, eixo: "v", abre: -1 },
    { x: 850, y: 1060, w: 85, eixo: "h", abre: -1 },
  ],
  andar: [
    { x: 425, y: 543, w: 80, eixo: "v", abre: -1 },
    { x: 495, y: 472, w: 77, eixo: "h", abre: -1 },
    { x: 780, y: 472, w: 77, eixo: "h", abre: -1 },
    { x: 500, y: 614, w: 78, eixo: "h", abre: 1 },
    { x: 642, y: 614, w: 78, eixo: "h", abre: 1 },
  ],
}
