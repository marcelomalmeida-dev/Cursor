import "@notionhq/custom-blocks/nds.css"
import "@notionhq/custom-blocks/scrollbars.css"
import { NotionCustomBlock, useContrastMode, useTheme } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App.tsx"
import { useNextTrip } from "./useNextTrip.ts"
import { useNow } from "./useNow.ts"
import "./index.css"

// Notion's shell takes a bare "\" as a shortcut, which would swallow it inside the forms.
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
  const now = useNow()
  const { data, view, setView, chosenId, choose, actions, notice } = useNextTrip()
  return (
    <App
      theme={theme === "dark" ? "dark" : "light"}
      contrast={contrast}
      data={data}
      view={view}
      onView={setView}
      chosenId={chosenId}
      onChoose={choose}
      actions={actions}
      notice={notice}
      now={now}
    />
  )
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <Live />
  </NotionCustomBlock>,
)
