# Casa · energia: contraste e visibilidade — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os cartões, a planta e o texto do bloco Casa · energia separam-se uns dos outros, sem sair da marca.

**Architecture:** Dois tokens novos em `index.css`: `--card` para os módulos de leitura e `--field` para a planta e a maquete. O contorno passa a `--ring`. A planta mistura a cor de consumo com `--field` e o máximo passa de 28% para 40%. Um teste lê o CSS e o `FloorPlan.tsx` e fixa estes valores.

**Tech Stack:** React 19, Vite 8, TypeScript, `node --experimental-strip-types --test`. Comandos a partir de `casa-energia/`.

## Global Constraints

- O fundo do bloco continua transparente, para assentar na página do Notion.
- `--card`: `#fbfaf8` claro, `#2a2a27` escuro. `--field`: `#ece8e1` claro, `#21211f` escuro.
- `--ring`: `#cdc8bf` claro, `#44433e` escuro. Contorno dos cartões, da planta e da maquete: `1px solid var(--ring)`.
- Números do topo, faixa «A controlar» e cartão do aparelho usam `--card`. Planta e maquete usam `--field`.
- Controlos de período, piso e vista mantêm o fundo transparente. O sublinhado laranja do controlo ativo fica.
- Nome da divisão na planta: `--text`. Consumo da divisão: `--muted`. Nomes dos aparelhos mantêm `--text`.
- Mistura de consumo: `--heat` com `--field`. Máximo 40%. Consumo zero fica em `--field`.
- Tipografia, símbolo, LEDs de 7 px, logótipos, etiquetas da planta e comportamento da maquete ficam como estão.
- O laranja continua reservado ao estado ativo, à avaria e ao símbolo.
- Fora deste passo: mudar o layout, ligar Equipamentos, e alterar logótipos, LEDs ou a reconstrução da maquete.
- Spec: `casa-energia/docs/2026-12-20-casa-energia-contraste-design.md`.

## File map

- Create: `casa-energia/test/contraste.test.ts` — tokens, contornos e mistura da planta.
- Modify: `casa-energia/blocks/casa-energia/src/index.css` — tokens, superfícies, contornos e texto da divisão.
- Modify: `casa-energia/blocks/casa-energia/src/FloorPlan.tsx` — mistura de consumo com `--field`, máximo 40%.

---

### Task 1: Superfícies e contornos

**Files:**
- Create: `casa-energia/test/contraste.test.ts`
- Modify: `casa-energia/blocks/casa-energia/src/index.css`

**Interfaces:**
- Consumes: tokens atuais em `.app` e `.app[data-theme="dark"]`.
- Produces: `--card`, `--field` e `--ring` nos dois temas. `.kpis`, `.watch` e `.card` com fundo `--card` e contorno `--ring`. `.plan` e `.h3d` com fundo `--field` e contorno `--ring`.

- [ ] **Step 1: Write the failing test**

Create `casa-energia/test/contraste.test.ts`:

```ts
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const css = readFileSync(new URL("../blocks/casa-energia/src/index.css", import.meta.url), "utf8")

function bloco(seletor: string) {
  const i = css.indexOf(seletor)
  assert.notEqual(i, -1, seletor)
  const abre = css.indexOf("{", i)
  const fecha = css.indexOf("}", abre)
  return css.slice(abre, fecha)
}

test("tokens de cartão, campo e contorno nos dois temas", () => {
  const claro = bloco(".app {")
  const escuro = bloco('.app[data-theme="dark"]')
  assert.match(claro, /--card:\s*#fbfaf8/)
  assert.match(claro, /--field:\s*#ece8e1/)
  assert.match(claro, /--ring:\s*#cdc8bf/)
  assert.match(escuro, /--card:\s*#2a2a27/)
  assert.match(escuro, /--field:\s*#21211f/)
  assert.match(escuro, /--ring:\s*#44433e/)
})

test("cartões em papel e planta num campo próprio, com contorno marcado", () => {
  for (const seletor of [".kpis {", ".watch {", ".card {"]) {
    const regra = bloco(seletor)
    assert.match(regra, /background:\s*var\(--card\)/)
    assert.match(regra, /border:\s*1px solid var\(--ring\)/)
  }
  for (const seletor of [".plan {", ".h3d {"]) {
    const regra = bloco(seletor)
    assert.match(regra, /background:\s*var\(--field\)/)
    assert.match(regra, /border:\s*1px solid var\(--ring\)/)
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL. `--card` ainda não existe, ou `.kpis` ainda usa `--raise` e `--line`.

- [ ] **Step 3: Write minimal implementation**

In `casa-energia/blocks/casa-energia/src/index.css`, add to `.app` after `--raise`:

```css
  --card: #fbfaf8;
  --field: #ece8e1;
  --ring: #cdc8bf;
```

Add to `.app[data-theme="dark"]` after `--raise`:

```css
  --card: #2a2a27;
  --field: #21211f;
  --ring: #44433e;
```

Replace the `.kpis` rule background and border:

```css
.kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 12px;
  border: 1px solid var(--ring);
  border-radius: 10px;
  background: var(--card);
}
```

Replace `.kpi + .kpi` border color:

```css
.kpi + .kpi {
  border-left: 1px solid var(--ring);
}
```

Replace the `.watch` rule:

```css
.watch {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid var(--ring);
  border-radius: 8px;
  background: var(--card);
  margin-bottom: 16px;
  font-size: 12px;
}
```

In the `@media (max-width: 520px)` block, keep the stacked KPI divider on `--ring`:

```css
  .kpi + .kpi {
    border-left: 0;
    border-top: 1px solid var(--ring);
  }
```

Replace `.plan` background and add the border:

```css
.plan {
  height: 600px;
  border: 1px solid var(--ring);
  border-radius: 10px;
  background: var(--field);
  padding: 12px;
  box-sizing: border-box;
}
```

Replace `.card` background and border:

```css
.card {
  border: 1px solid var(--ring);
  border-radius: 10px;
  padding: 14px 16px;
  background: var(--card);
}
```

Replace `.h3d` background and add the border:

```css
.h3d {
  position: relative;
  height: 600px;
  border: 1px solid var(--ring);
  border-radius: 10px;
  background: var(--field);
  overflow: hidden;
}
```

Change the 3D label halo from `--raise` to `--field`, because the label sits on the house field:

```css
  text-shadow: 0 0 3px var(--field), 0 0 3px var(--field), 0 0 2px var(--field);
```

Leave `.seg`, `.pisos`, period controls, the active orange underline, LEDs, logos and typography unchanged. Leave hover fills that still use `--raise`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test && npm run check`
Expected: PASS. The existing 19 tests stay green, and the two new tests pass. `check` exits 0.

- [ ] **Step 5: Commit**

```bash
git add casa-energia/test/contraste.test.ts casa-energia/blocks/casa-energia/src/index.css
git commit -m "fix(casa-energia): cartões em papel e planta num campo próprio"
```

---

### Task 2: Nome, consumo e cor da divisão

**Files:**
- Modify: `casa-energia/test/contraste.test.ts`
- Modify: `casa-energia/blocks/casa-energia/src/index.css`
- Modify: `casa-energia/blocks/casa-energia/src/FloorPlan.tsx`

**Interfaces:**
- Consumes: `--field`, `--text`, `--muted`, `--heat` from Task 1.
- Produces: `.room .rn` fill `--text`. `.room .rk` fill `--muted`. Room fill `color-mix(in srgb, var(--heat) ${alpha}%, var(--field))` with `alpha = Math.round((k / maxRoom) * 40)`.

- [ ] **Step 1: Write the failing test**

Append to `casa-energia/test/contraste.test.ts`:

```ts
const planta = readFileSync(new URL("../blocks/casa-energia/src/FloorPlan.tsx", import.meta.url), "utf8")

test("nome e consumo da divisão ficam mais escuros", () => {
  assert.match(bloco(".room .rn {"), /fill:\s*var\(--text\)/)
  assert.match(bloco(".room .rk {"), /fill:\s*var\(--muted\)/)
})

test("a cor de consumo mistura com o campo e chega a 40%", () => {
  assert.match(planta, /Math\.round\(\(k \/ maxRoom\) \* 40\)/)
  assert.match(planta, /var\(--heat\) \$\{alpha\}%, var\(--field\)/)
  assert.doesNotMatch(planta, /\* 28\)/)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL. `.room .rn` ainda usa `--muted`, `.room .rk` ainda usa `--faint`, e a planta ainda mistura 28% com `--bg`.

- [ ] **Step 3: Write minimal implementation**

In `index.css`:

```css
.room .rn {
  font-family: var(--sans);
  font-size: 28px;
  font-weight: 600;
  fill: var(--text);
  pointer-events: none;
}
.room .rk {
  font-family: var(--mono);
  font-size: 22px;
  fill: var(--muted);
  pointer-events: none;
}
```

In `FloorPlan.tsx`, replace the alpha and the fill. Leave the rest of the room group unchanged:

```tsx
          const alpha = Math.round((k / maxRoom) * 40)
```

```tsx
                style={{ fill: `color-mix(in srgb, var(--heat) ${alpha}%, var(--field))` }}
```

Appliance name fill stays `var(--text)`. Do not change label placement, LEDs, or marker colors.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test && npm run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add casa-energia/test/contraste.test.ts casa-energia/blocks/casa-energia/src/index.css casa-energia/blocks/casa-energia/src/FloorPlan.tsx
git commit -m "fix(casa-energia): nome e consumo da divisão com mais contraste"
```

---

### Task 3: Pré-visualização

**Files:**
- None, unless a check fails. A failure returns to Task 1 or Task 2.

**Interfaces:**
- Consumes: the preview at `http://127.0.0.1:5173/preview.html`. If that server is down, start `npm run preview` from `casa-energia/` and leave it running.
- Produces: screenshots of light and dark, plan and card, plus one 390 px wide view.

- [ ] **Step 1: Run the automated checks**

Run: `npm test && npm run check`
Expected: PASS and exit 0.

- [ ] **Step 2: Open the preview**

Open these URLs and confirm each view:

- `http://127.0.0.1:5173/preview.html?modo=planta`
- `http://127.0.0.1:5173/preview.html?modo=planta&theme=dark`
- `http://127.0.0.1:5173/preview.html?sel=frigorifico&modo=planta`
- `http://127.0.0.1:5173/preview.html?modo=planta` at 390 px width

Expected: KPI strip, «A controlar» and the appliance card are lighter than the plan in the light theme, and a step above the page in the dark theme. The border reads against both surfaces. Room names and kWh read without effort. The highest-consuming room is visibly stronger than a low-consuming room. Period, floor and view controls stay visible at 390 px. The orange active underline stays.

- [ ] **Step 3: Commit only if a fix was required**

If Step 2 required a code fix, commit that fix with a message that names the contrast problem it closes. If nothing changed, do not create an empty commit.
