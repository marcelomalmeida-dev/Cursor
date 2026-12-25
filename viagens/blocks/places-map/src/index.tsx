import "@notionhq/custom-blocks/nds.css"
import "@notionhq/custom-blocks/scrollbars.css"
import { NotionCustomBlock, useContrastMode, useTheme } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App.tsx"
import { usePlacesMap } from "./usePlacesMap.ts"
import "./index.css"

window.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "\\" && !event.metaKey && !event.ctrlKey) {
      event.stopImmediatePropagation()
    }
  },
  true,
)

function Live() {
  const theme = useTheme()
  const contrast = useContrastMode()
  const data = usePlacesMap()
  return <App theme={theme === "dark" ? "dark" : "light"} contrast={contrast} data={data} />
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <Live />
  </NotionCustomBlock>,
)
