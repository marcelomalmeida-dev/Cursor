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
