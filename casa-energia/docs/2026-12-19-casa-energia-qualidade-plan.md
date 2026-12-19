# Casa · energia: olhar, limpeza e desempenho — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O bloco abre no consumo e no que precisa de atenção, as divisões mostram avaria ou falta de sinal, a planta deixa de ter nomes sobrepostos, Bosch, LG e Beko levam o logótipo oficial, e a maquete 3D deixa de se reconstruir inteira a cada clique.

**Architecture:** O estado da divisão e a posição dos nomes da planta ficam em funções puras em `model.ts` e `planLabels.ts`, testadas com `node --test`. A planta e a maquete só desenham o resultado. A maquete passa a ter dois grupos Three.js: `estrutura` (paredes, lajes, mobília) e `estado` (chão, aparelhos, LEDs, etiquetas). Os logótipos são ficheiros oficiais importados pelo Vite; se o ficheiro oficial não chegar, a marca fica só com o nome.

**Tech Stack:** React 19, Three.js 0.187, Vite 8, TypeScript, `node --experimental-strip-types --test`. Comandos a partir de `casa-energia/`.

## Global Constraints

- Fora deste passo: ligar a base Equipamentos, leituras reais das tomadas, e partir o código 3D em carregamento separado.
- Os dados continuam os do bloco, em `useCasaData.ts`.
- A cor de cada divisão continua a ser o consumo do período.
- LED da divisão: 7 px. Laranja (`--signal`) se houver avaria. Aço (`--heat`) se houver falta de sinal e nenhuma avaria. Sem LED quando a divisão está normal. A avaria ganha à falta de sinal.
- A lista «Quem gasta mais» fica com o mesmo conteúdo e sem destaque novo.
- O cartão, os separadores Consumo e Dados, e o símbolo da marca ficam como estão.
- Logótipo sem alteração de forma, cor ou proporção. Tema claro: versão oficial para fundo claro. Tema escuro: versão oficial negativa ou branca da mesma origem, quando existir.
- Na vista da casa inteira o logótipo 3D fica escondido, mesmo com um aparelho escolhido. Num piso, o logótipo aparece. Decisão do Marcelo, 19 dez 2026.
- Insuatherm e Alanol ficam só com o nome. Se o ficheiro oficial de Bosch, LG ou Beko não estiver disponível, essa marca fica só com o nome.
- Não se usam ficheiros de sítios de download livres, nem os SVG do Simple Icons.
- Se o browser não mostrar 3D, a mensagem atual mantém-se: «Este browser não mostra 3D. Usa a vista Planta.»
- Os testes atuais de `model.ts` mantêm-se.

## File map

- Modify: `casa-energia/blocks/casa-energia/src/model.ts` — `estadoDivisao`.
- Modify: `casa-energia/test/model.test.ts` — testes do LED da divisão.
- Create: `casa-energia/blocks/casa-energia/src/planLabels.ts` — posição dos nomes da planta.
- Create: `casa-energia/test/planLabels.test.ts` — sobreposição e nomes dentro do quadro.
- Modify: `casa-energia/blocks/casa-energia/src/FloorPlan.tsx` — LED na divisão e nomes calculados.
- Modify: `casa-energia/blocks/casa-energia/src/House3D.tsx` — LED na etiqueta, reconstrução parcial, logótipo na frente.
- Create: `casa-energia/blocks/casa-energia/src/logos.ts` — marca → ficheiro oficial, ou `null`.
- Create: `casa-energia/blocks/casa-energia/src/assets/logos/` — ficheiros oficiais, só os que se conseguirem descarregar da origem oficial.
- Modify: `casa-energia/blocks/casa-energia/src/Detail.tsx` — logótipo ao lado da marca.
- Modify: `casa-energia/blocks/casa-energia/src/index.css` — LED de 7 px na etiqueta da divisão e logótipo no cartão.
- Modify: `casa-energia/blocks/casa-energia/src/css.d.ts` — tipos dos ficheiros de imagem.

A ordem de abertura (período, consumo, custo, potência, «A controlar», casa) já está em `App.tsx`. Não se mexe.

---

### Task 1: Estado da divisão

**Files:**
- Modify: `casa-energia/blocks/casa-energia/src/model.ts`
- Test: `casa-energia/test/model.test.ts`

**Interfaces:**
- Consumes: `Appliance`, `Estado`.
- Produces: `export type EstadoDivisao = "avariado" | "sem-sinal"` e `export function estadoDivisao(lista: Appliance[], divisao: string): EstadoDivisao | null`.

- [ ] **Step 1: Write the failing test**

Acrescentar no fim de `casa-energia/test/model.test.ts`:

```ts
import { estadoDivisao } from "../blocks/casa-energia/src/model.ts"

function ap(id: string, divisao: string, estado: "ligado" | "espera" | "sem-sinal" | "avariado") {
  return {
    id,
    nome: id,
    divisao,
    x: 0,
    y: 0,
    potencia: 1,
    agora: 0,
    estado,
    diario: [1],
  }
}

test("estado da divisão: avaria ganha à falta de sinal", () => {
  assert.equal(estadoDivisao([ap("a", "despensa", "avariado"), ap("b", "despensa", "sem-sinal")], "despensa"), "avariado")
  assert.equal(estadoDivisao([ap("a", "sala", "sem-sinal"), ap("b", "sala", "ligado")], "sala"), "sem-sinal")
  assert.equal(estadoDivisao([ap("a", "cozinha", "ligado"), ap("b", "cozinha", "espera")], "cozinha"), null)
  assert.equal(estadoDivisao([ap("a", "sala", "avariado")], "despensa"), null)
})

test("nos dados da casa, Despensa fica avariada e Sala sem sinal", () => {
  const lista = sampleAppliances(new Date(2026, 11, 19))
  assert.equal(estadoDivisao(lista, "despensa"), "avariado")
  assert.equal(estadoDivisao(lista, "sala"), "sem-sinal")
  assert.equal(estadoDivisao(lista, "hall"), null)
})
```

O import de `estadoDivisao` junta-se ao import que já existe no topo do ficheiro. Não deixar um segundo `import` a meio.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL, `estadoDivisao` is not exported.

- [ ] **Step 3: Write minimal implementation**

No fim de `model.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/model.ts casa-energia/test/model.test.ts
git commit -m "feat(casa-energia): estado da divisão para o LED"
```

---

### Task 2: LED na planta

**Files:**
- Modify: `casa-energia/blocks/casa-energia/src/FloorPlan.tsx`
- Modify: `casa-energia/blocks/casa-energia/src/index.css`

**Interfaces:**
- Consumes: `estadoDivisao(lista, divisao)` from Task 1.
- Produces: na planta, um `circle.room-led` de raio 3.5 junto ao nome da divisão.

- [ ] **Step 1: Draw the LED**

Em `FloorPlan.tsx`, importar `estadoDivisao`. Dentro do `rooms.map`, depois do nome:

```tsx
const estado = estadoDivisao(props.aparelhos, r.id)
```

E no SVG, a seguir ao `<text className="rn">`:

```tsx
{estado && (
  <circle
    className={`room-led ${estado}`}
    cx={r.x + 14 + r.nome.length * 15 + 10}
    cy={r.y + 24}
    r={3.5}
  />
)}
```

O raio 3.5 no viewBox dá cerca de 7 px no ecrã da planta.

- [ ] **Step 2: Style it**

No fim de `index.css`:

```css
.room-led.avariado {
  fill: var(--signal);
}
.room-led.sem-sinal {
  fill: var(--heat);
}
```

- [ ] **Step 3: Check types**

Run: `npm run check`
Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/FloorPlan.tsx casa-energia/blocks/casa-energia/src/index.css
git commit -m "feat(casa-energia): LED de estado na divisão da planta"
```

---

### Task 3: Nomes da planta sem sobreposição

**Files:**
- Create: `casa-energia/blocks/casa-energia/src/planLabels.ts`
- Create: `casa-energia/test/planLabels.test.ts`
- Modify: `casa-energia/blocks/casa-energia/src/FloorPlan.tsx`

**Interfaces:**
- Consumes: posições `x`, `y`, raio do marcador, nome, divisão.
- Produces:

```ts
export type NomePlanta = {
  id: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
  texto: string
}

export function nomesPlanta(input: {
  aparelhos: { id: string; nome: string; divisao: string; x: number; y: number; r: number }[]
  rooms: { id: string; x: number; y: number; w: number; h: number }[]
  viewW: number
  viewH: number
  contorno: { x: number; y: number; w: number; h: number }
}): NomePlanta[]
```

Regras, por esta ordem:
1. Aparelhos no mesmo sítio (grelha de 30) afastam-se 40 e alternam o nome por cima e por baixo, como hoje.
2. A caixa do nome mede `nome.length * 12` de largura e 22 de altura. Âncora `end` se `x > viewW - 70`, `start` se `x < 110`, senão `middle`.
3. Se a caixa sai do quadro (`viewW` × `viewH`), o nome passa para dentro da divisão do aparelho, com âncora `start` se o marcador está na metade esquerda da divisão e `end` se está na metade direita. A baseline fica dentro da divisão, 16 unidades abaixo do topo ou acima do fundo, a que estiver mais perto do marcador.
4. Percorrer a lista pela ordem recebida. Se a caixa de um nome cruza a de um nome já colocado, esse nome passa para baixo do marcador (`y + r + 15`). Se ainda cruzar, fica assim.

- [ ] **Step 1: Write the failing test**

`casa-energia/test/planLabels.test.ts`:

```ts
import { test } from "node:test"
import assert from "node:assert/strict"
import { nomesPlanta } from "../blocks/casa-energia/src/planLabels.ts"

const room = { id: "cave-wc", x: 725, y: 470, w: 245, h: 130 }

function caixa(n: { x: number; y: number; anchor: string; texto: string }) {
  const w = n.texto.length * 12
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22, bottom: n.y }
}

function cruzam(a: ReturnType<typeof caixa>, b: ReturnType<typeof caixa>) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

test("dois nomes da zona técnica não se cruzam e ficam dentro do quadro", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "bomba-calor", nome: "Bomba de calor (AQS)", divisao: "cave-wc", x: 930, y: 522, r: 16 },
      { id: "bomba-agua", nome: "Bomba de água", divisao: "cave-wc", x: 845, y: 572, r: 12 },
    ],
    rooms: [room],
    viewW: 1020,
    viewH: 652,
    contorno: { x: 18, y: 18, w: 982, h: 612 },
  })
  assert.equal(nomes.length, 2)
  const [a, b] = nomes.map(caixa)
  assert.equal(cruzam(a, b), false)
  for (const c of [a, b]) {
    assert.ok(c.left >= 0 && c.right <= 1020)
    assert.ok(c.top >= 0 && c.bottom <= 652)
  }
})

test("placa e exaustor no mesmo sítio ficam um por cima e outro por baixo", () => {
  const nomes = nomesPlanta({
    aparelhos: [
      { id: "placa", nome: "Placa", divisao: "cozinha", x: 78, y: 137, r: 14 },
      { id: "exaustor", nome: "Exaustor", divisao: "cozinha", x: 78, y: 137, r: 10 },
    ],
    rooms: [{ id: "cozinha", x: 48, y: 47, w: 377, h: 551 }],
    viewW: 1020,
    viewH: 1090,
    contorno: { x: 18, y: 18, w: 982, h: 1057 },
  })
  const ys = nomes.map((n) => n.y)
  assert.ok(ys[0] < 137 && ys[1] > 137 || ys[1] < 137 && ys[0] > 137)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL, cannot find `planLabels.ts`.

- [ ] **Step 3: Write the implementation**

`casa-energia/blocks/casa-energia/src/planLabels.ts`:

```ts
export type NomePlanta = {
  id: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
  texto: string
}

type AparelhoNome = { id: string; nome: string; divisao: string; x: number; y: number; r: number }
type RoomBox = { id: string; x: number; y: number; w: number; h: number }

function largura(nome: string) {
  return nome.length * 12
}

function caixa(n: NomePlanta) {
  const w = largura(n.texto)
  const left = n.anchor === "end" ? n.x - w : n.anchor === "start" ? n.x : n.x - w / 2
  return { left, right: left + w, top: n.y - 22, bottom: n.y + 2 }
}

function cruzam(a: NomePlanta, b: NomePlanta) {
  const A = caixa(a)
  const B = caixa(b)
  return A.left < B.right && A.right > B.left && A.top < B.bottom && A.bottom > B.top
}

function dentro(n: NomePlanta, viewW: number, viewH: number) {
  const c = caixa(n)
  return c.left >= 0 && c.right <= viewW && c.top >= 0 && c.bottom <= viewH
}

export function nomesPlanta(input: {
  aparelhos: AparelhoNome[]
  rooms: RoomBox[]
  viewW: number
  viewH: number
  contorno: { x: number; y: number; w: number; h: number }
}): NomePlanta[] {
  const grupos = new Map<string, string[]>()
  for (const a of input.aparelhos) {
    const k = `${Math.round(a.x / 30)},${Math.round(a.y / 30)}`
    grupos.set(k, [...(grupos.get(k) ?? []), a.id])
  }
  const rooms = new Map(input.rooms.map((r) => [r.id, r]))
  const postos: NomePlanta[] = []

  for (const a of input.aparelhos) {
    const g = grupos.get(`${Math.round(a.x / 30)},${Math.round(a.y / 30)}`)!
    const i = g.indexOf(a.id)
    const dx = (i - (g.length - 1) / 2) * 40
    const cima = g.length > 1 && i % 2 === 1
    const cx = a.x + dx
    let below = !cima && a.y < input.contorno.y + input.contorno.h - 90
    let anchor: NomePlanta["anchor"] = a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle"
    let x = cx
    let y = below ? a.y + a.r + 15 : a.y - a.r - 7
    let nome: NomePlanta = { id: a.id, x, y, anchor, texto: a.nome }

    if (!dentro(nome, input.viewW, input.viewH)) {
      const room = rooms.get(a.divisao)
      if (room) {
        const esquerda = a.x < room.x + room.w / 2
        anchor = esquerda ? "start" : "end"
        x = esquerda ? room.x + 8 : room.x + room.w - 8
        y = a.y < room.y + room.h / 2 ? room.y + 18 : room.y + room.h - 8
        nome = { id: a.id, x, y, anchor, texto: a.nome }
      }
    }

    if (postos.some((p) => cruzam(p, nome))) {
      below = true
      y = a.y + a.r + 15
      nome = { id: a.id, x: cx, y, anchor: a.x > input.viewW - 70 ? "end" : a.x < 110 ? "start" : "middle", texto: a.nome }
      if (!dentro(nome, input.viewW, input.viewH)) {
        const room = rooms.get(a.divisao)
        if (room) {
          const esquerda = a.x < room.x + room.w / 2
          nome = {
            id: a.id,
            x: esquerda ? room.x + 8 : room.x + room.w - 8,
            y: room.y + room.h - 8,
            anchor: esquerda ? "start" : "end",
            texto: a.nome,
          }
        }
      }
    }
    postos.push(nome)
  }
  return postos
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS. Se o teste da zona técnica falhar porque os nomes ainda se cruzam, ajustar só as constantes de `planLabels.ts` até o teste passar. Não mudar a regra: o nome mais tarde na lista é o que se desloca.

- [ ] **Step 5: Use it in the plan**

Em `FloorPlan.tsx`, calcular `nomesPlanta` uma vez e desenhar o texto a partir do resultado. Manter o marcador (`circle`) na posição atual, incluindo o desvio dos aparelhos no mesmo sítio. A função `desvio` pode ficar para os círculos; os nomes vêm de `nomesPlanta`.

```tsx
const viewH = piso === "cave" ? contorno.h + 40 : H
const nomes = nomesPlanta({
  aparelhos: aparelhos.map((a, i) => ({
    id: a.id,
    nome: a.nome,
    divisao: a.divisao,
    x: a.x,
    y: a.y,
    r: raio(consumos[i], max),
  })),
  rooms,
  viewW: W,
  viewH,
  contorno,
})
const nomeDe = new Map(nomes.map((n) => [n.id, n]))
```

No marcador:

```tsx
const n = nomeDe.get(a.id)!
<text x={n.x} y={n.y} textAnchor={n.anchor}>
  {n.texto}
</text>
```

- [ ] **Step 6: Check**

Run: `npm test && npm run check`
Expected: both exit 0.

- [ ] **Step 7: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/planLabels.ts casa-energia/test/planLabels.test.ts casa-energia/blocks/casa-energia/src/FloorPlan.tsx
git commit -m "fix(casa-energia): nomes da planta sem sobreposição"
```

---

### Task 4: LED e etiquetas na maquete

**Files:**
- Modify: `casa-energia/blocks/casa-energia/src/House3D.tsx`
- Modify: `casa-energia/blocks/casa-energia/src/index.css`

**Interfaces:**
- Consumes: `estadoDivisao`.
- Produces: a etiqueta `.l3.room` mostra o nome, o consumo e, quando há estado, um `<i class="room-led avariado|sem-sinal">`.

A etiqueta do aparelho já fica escondida (`dataset.hidden = "1"`) salvo quando o aparelho está escolhido, e `setHover` mostra-a sob o cursor. Confirmar isso no código antes de alterar. Se continuar assim, não mudar essa regra.

- [ ] **Step 1: Put the LED in the room label**

Alterar `addLabel` para aceitar um estado opcional:

```ts
const addLabel = (
  title: string,
  sub: string | null,
  pos: THREE.Vector3,
  cls: string,
  id?: string,
  estado?: "avariado" | "sem-sinal" | null,
) => {
  const el = document.createElement("div")
  el.className = `l3 ${cls}`
  const b = document.createElement("b")
  b.textContent = title
  el.appendChild(b)
  if (estado) {
    const led = document.createElement("i")
    led.className = `room-led ${estado}`
    el.appendChild(led)
  }
  if (sub) {
    const sp = document.createElement("span")
    sp.textContent = sub
    el.appendChild(sp)
  }
  if (id) el.dataset.hidden = id === selecionado ? "0" : "1"
  labelHost.appendChild(el)
  s.labels.push({ el, pos, id })
}
```

Na etiqueta da divisão, quando `vista !== "todos"`:

```ts
addLabel(
  r.nome,
  k > 0 ? kwh(k) : null,
  new THREE.Vector3(x1 + 0.3, y + 0.05, z2 - 0.3),
  "room",
  undefined,
  estadoDivisao(aparelhos, r.id),
)
```

- [ ] **Step 2: Style the 7 px LED**

```css
.l3 .room-led {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-left: 6px;
  vertical-align: middle;
}
.l3 .room-led.avariado {
  background: var(--signal);
}
.l3 .room-led.sem-sinal {
  background: var(--heat);
}
```

- [ ] **Step 3: Check**

Run: `npm run check`
Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/House3D.tsx casa-energia/blocks/casa-energia/src/index.css
git commit -m "feat(casa-energia): LED de estado na etiqueta 3D da divisão"
```

---

### Task 5: Maquete sem reconstruir a estrutura

**Files:**
- Modify: `casa-energia/blocks/casa-energia/src/House3D.tsx`

**Interfaces:**
- Consumes: a cena atual.
- Produces: `Stage.estrutura` e `Stage.estado`, dois `THREE.Group` filhos de `group`. A estrutura só se volta a construir quando mudam `vista`, `theme`, `rooms`, `contorno`, `mobilia`, `portas`, `janelas`, `poligono` ou `alpendre`. O estado volta a construir-se quando mudam `aparelhos`, `dias`, `porDivisao`, `divisao` ou `selecionado`.

Hoje um único `useEffect` apaga todos os filhos de `s.group` e depende também da seleção, do período e da divisão.

- [ ] **Step 1: Split the groups**

Em `Stage`, acrescentar:

```ts
estrutura: THREE.Group
estado: THREE.Group
chaveEstrutura: string
```

No arranque, em vez de um só `group` com o conteúdo:

```ts
const group = new THREE.Group()
const estrutura = new THREE.Group()
const estado = new THREE.Group()
group.add(estrutura)
group.add(estado)
scene.add(group)
```

- [ ] **Step 2: Rebuild structure only when the key changes**

```ts
const chaveEstrutura = [vista, theme, rooms, contorno, mobilia, portas, janelas, poligono, alpendre]
  .map((v) => JSON.stringify(v))
  .join("|")
```

`JSON.stringify` de um `Map` não se aplica aqui: estes props são arrays e objetos simples. Se `s.chaveEstrutura === chaveEstrutura`, não limpar `s.estrutura`. Caso contrário, limpar só `s.estrutura` (dispose das geometrias) e voltar a construir lajes, paredes, portas, janelas, alpendre e mobília, como o efeito atual faz hoje entre a criação dos materiais e o ciclo dos aparelhos. As etiquetas de divisão e de piso passam para a reconstrução do estado, porque o consumo e o LED mudam sem a parede mudar.

- [ ] **Step 3: Always rebuild state**

Limpar só `s.estado`, `s.labels` e o host das etiquetas. Voltar a pôr:
- o tom do chão de cada divisão e o `userData` de picking
- as etiquetas de divisão, com nome, consumo e LED
- as etiquetas de piso na vista da casa toda
- aparelhos, halo, ícone de estado, anel de seleção e etiqueta do aparelho

`s.pickables` inclui os chãos e os aparelhos. Os chãos pertencem ao grupo `estado`, para o tom poder mudar sem tocar nas paredes.

- [ ] **Step 4: Keep the camera rule**

A câmara só se reposiciona quando `s.lastVista !== vista`, como hoje.

- [ ] **Step 5: Check**

Run: `npm run check && npm test`
Expected: both exit 0.

Verificação manual na pré-visualização (`npm run preview`, `http://127.0.0.1:5173/preview.html`): clicar um aparelho. As paredes não piscam nem desaparecem. Mudar de piso reconstrói a casa desse piso.

- [ ] **Step 6: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/House3D.tsx
git commit -m "perf(casa-energia): a maquete 3D só reconstrói a estrutura quando o piso ou o tema mudam"
```

---

### Task 6: Logótipos oficiais

**Files:**
- Create: `casa-energia/blocks/casa-energia/src/logos.ts`
- Create: `casa-energia/blocks/casa-energia/src/assets/logos/` (só ficheiros oficiais obtidos)
- Modify: `casa-energia/blocks/casa-energia/src/css.d.ts`
- Modify: `casa-energia/blocks/casa-energia/src/Detail.tsx`
- Modify: `casa-energia/blocks/casa-energia/src/House3D.tsx`
- Modify: `casa-energia/blocks/casa-energia/src/index.css`

**Interfaces:**
- Produces:

```ts
export function logoMarca(marca: string | undefined, theme: "light" | "dark"): string | null
```

Devolve o URL do ficheiro importado, ou `null` se essa marca não tiver ficheiro oficial no bloco.

- [ ] **Step 1: Fetch official files**

Descarregar só destas páginas, verificadas a 19 dez 2026:
- Bosch: https://www.bosch-home.com/us/en/c/spotlight/blt291570c5b150eb00/brand-assets
- LG: https://www.lg.com/global/our-identity/brand-assets/
- Beko: https://www.bekoeurope.com/press-room/logos/beko/

Guardar em `src/assets/logos/` com o nome da marca em minúsculas: `bosch-light`, `bosch-dark`, `lg-light`, `lg-dark`, `beko-light`, `beko-dark`, com a extensão original (`svg` ou `png`). Se a origem só der uma versão, usar esse ficheiro nos dois temas. Se o download oficial falhar, não criar ficheiro para essa marca e não ir a outro sítio.

Não redesenhar, não recolorir, não cortar.

- [ ] **Step 2: Map the brand**

`css.d.ts`:

```ts
declare module "*.css"
declare module "*.svg" {
  const src: string
  export default src
}
declare module "*.png" {
  const src: string
  export default src
}
```

`logos.ts` importa só os ficheiros que existem. Exemplo quando os seis existem:

```ts
import boschLight from "./assets/logos/bosch-light.svg"
import boschDark from "./assets/logos/bosch-dark.svg"
import lgLight from "./assets/logos/lg-light.png"
import lgDark from "./assets/logos/lg-dark.png"
import bekoLight from "./assets/logos/beko-light.png"
import bekoDark from "./assets/logos/beko-dark.png"

const LOGOS: Record<string, { light: string; dark: string }> = {
  Bosch: { light: boschLight, dark: boschDark },
  LG: { light: lgLight, dark: lgDark },
  Beko: { light: bekoLight, dark: bekoDark },
}

export function logoMarca(marca: string | undefined, theme: "light" | "dark"): string | null {
  if (!marca) return null
  const hit = LOGOS[marca]
  return hit ? hit[theme] : null
}
```

A extensão real é a do ficheiro descarregado. Ajustar os imports a essa extensão. Insuatherm e Alanol não entram em `LOGOS`.

- [ ] **Step 3: Show it on the Dados tab**

`Detail` passa a receber `theme: "light" | "dark"`. `App.tsx` já tem `theme` e passa-o.

No separador Dados, o campo Marca:

```tsx
const logo = logoMarca(a.marca, theme)
```

```tsx
<div>
  <div className="lbl">Marca</div>
  <div className="v marca">
    {logo && <img className="logo-marca" src={logo} alt="" />}
    <span>{a.marca?.trim() ? a.marca : "—"}</span>
  </div>
</div>
```

`alt` vazio porque o nome da marca está ao lado.

```css
.marca {
  display: flex;
  align-items: center;
  gap: 8px;
}
.logo-marca {
  height: 16px;
  width: auto;
  display: block;
}
```

- [ ] **Step 4: Show it on the 3D appliance**

Depois de `buildModel`, se `logoMarca(a.marca, theme)` não for `null` e `vista !== "todos"`. Na casa toda o logótipo fica escondido, mesmo com o aparelho escolhido:

```ts
const src = logoMarca(a.marca, theme)
if (src && vista !== "todos") {
  const tex = new THREE.TextureLoader().load(src)
  tex.colorSpace = THREE.SRGBColorSpace
  const placa = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.08),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
  placa.position.set(0, Math.min(altura * 0.55, altura - 0.08), raio + 0.01)
  group.add(placa)
}
```

A frente local do modelo é +Z antes da rotação do aparelho; o plano fica filho do `group`, por isso acompanha `rot`.

- [ ] **Step 5: Check**

Run: `npm run check && npm test`
Expected: both exit 0.

- [ ] **Step 6: Commit**

```bash
git add casa-energia/blocks/casa-energia/src/logos.ts casa-energia/blocks/casa-energia/src/assets/logos casa-energia/blocks/casa-energia/src/css.d.ts casa-energia/blocks/casa-energia/src/Detail.tsx casa-energia/blocks/casa-energia/src/App.tsx casa-energia/blocks/casa-energia/src/House3D.tsx casa-energia/blocks/casa-energia/src/index.css
git commit -m "feat(casa-energia): logótipo oficial no cartão e na maquete"
```

---

### Task 7: Verificação visual

**Files:** nenhum, salvo correção de um falhanço encontrado aqui.

- [ ] **Step 1: Run the suite**

Run: `npm test && npm run check`
Expected: both exit 0.

- [ ] **Step 2: Open the preview**

`npm run preview` em `casa-energia/`, página `http://127.0.0.1:5173/preview.html`.

Confirmar, com os dados iniciais:
- abertura: período, consumo, custo, potência, «A controlar», depois a casa
- Planta, R/C: LED laranja na Despensa, LED aço na Sala, nomes sem sobreposição
- Planta, Cave: «Bomba de calor (AQS)» e «Bomba de água» sem se cruzarem e dentro do quadro
- 3D, R/C: a etiqueta da Despensa tem o LED laranja; a etiqueta de um aparelho só aparece ao escolher ou passar o cursor
- cartão Dados da máquina de secar: logótipo Beko ao lado do nome, se o ficheiro oficial entrou; senão, só o nome
- cartão Dados da placa: Bosch, com a mesma regra
- um clique num aparelho mantém as paredes e a mobília

- [ ] **Step 3: Commit any fix found in this pass, then stop**

O deploy fica para depois desta verificação, no worker `casa-energia`, com `ntn workers deploy` sem `--name`, tag `live/casa-energia-2026-12-19d` se o deploy for no mesmo dia, e leitura das bindings da instância `43b69d3ce30a8139ba8ddd5c2afd9d9d`.
