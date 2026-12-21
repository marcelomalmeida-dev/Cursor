// Pré-visualização fora do Notion: npm run preview, depois ?theme=dark.
import ReactDOM from "react-dom/client"
import { App } from "./App"
import "./index.css"

import type { Periodo, Piso } from "./model"
import type { Lang } from "./i18n"

const q = new URLSearchParams(location.search)
const theme = q.get("theme") === "dark" ? "dark" : "light"
const initial = {
  periodo: (q.get("periodo") as Periodo | null) ?? undefined,
  sel: q.get("sel") ?? undefined,
  divisao: q.get("divisao") ?? undefined,
  piso: (q.get("piso") as Piso | null) ?? undefined,
  vista: q.get("vista") === "todos" ? ("todos" as const) : undefined,
  modo: q.get("modo") === "planta" ? ("planta" as const) : undefined,
  lang: q.get("lang") === "en" || q.get("lang") === "pt" ? (q.get("lang") as Lang) : undefined,
  painel: q.get("aba") === "analise" ? ("analise" as const) : q.get("aba") === "consumo" ? ("consumo" as const) : undefined,
}
document.body.style.background = theme === "dark" ? "#0e0e0d" : "#f6f4f1"
ReactDOM.createRoot(document.getElementById("root")!).render(<App theme={theme} storageKey="preview" initial={initial} />)
