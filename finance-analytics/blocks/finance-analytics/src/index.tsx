import "@notionhq/custom-blocks/nds.css"
import { NotionCustomBlock } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App"
import "./index.css"

// SDK swaps the block for a message log on bare "\" keydown (field guide §13).
window.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "\\" && !event.metaKey && !event.ctrlKey) {
      event.stopImmediatePropagation()
    }
  },
  true,
)

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <App />
  </NotionCustomBlock>,
)
