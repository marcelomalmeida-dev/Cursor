import "@notionhq/custom-blocks/nds.css"
import { getInstance } from "@notionhq/custom-blocks"
import { NotionCustomBlock, useTheme } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App"
import "./index.css"

// O SDK troca o bloco por um registo de mensagens com "\" (field guide §13).
window.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "\\" && !event.metaKey && !event.ctrlKey) event.stopImmediatePropagation()
  },
  true,
)

function storageKey(): string {
  try {
    const i = getInstance()
    return i.type === "view" ? `view:${i.viewId}` : `block:${i.blockId}`
  } catch {
    return "local"
  }
}

function Themed() {
  const theme = useTheme()
  return <App theme={theme === "dark" ? "dark" : "light"} storageKey={storageKey()} />
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <Themed />
  </NotionCustomBlock>,
)
