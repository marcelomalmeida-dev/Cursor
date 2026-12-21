import "@fontsource/archivo/600.css"
import "@fontsource/archivo/700.css"
import "@fontsource/ibm-plex-sans/400.css"
import "@fontsource/ibm-plex-sans/500.css"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import "@notionhq/custom-blocks/nds.css"
import { NotionCustomBlock, useTheme } from "@notionhq/custom-blocks/react"
import { useState } from "react"
import ReactDOM from "react-dom/client"
import { App } from "./App"
import { useSystemData } from "./useSystemData"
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
  const [activity, setActivity] = useState<"30" | "7" | "all">("30")
  const data = useSystemData(activity)
  return (
    <App
      theme={theme === "dark" ? "dark" : "light"}
      data={data}
      onWindowChange={setActivity}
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
