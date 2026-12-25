import "@notionhq/custom-blocks/nds.css"
import { NotionCustomBlock, useContainingPage, useTheme } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App.tsx"
import { emptyHeader, useTripHeader } from "./useTripHeader.ts"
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

function LivePage({ page }: { page: Parameters<typeof useTripHeader>[0] }) {
  const theme = useTheme()
  const data = useTripHeader(page)
  return <App theme={theme === "dark" ? "dark" : "light"} data={data} />
}

function Live() {
  const theme = useTheme()
  const containing = useContainingPage()
  if (containing.status === "success" && containing.type === "page") {
    return <LivePage page={containing.page} />
  }
  const data =
    containing.status === "loading"
      ? emptyHeader
      : {
          trip: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
          stays: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
          transports: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
          places: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
        }
  return <App theme={theme === "dark" ? "dark" : "light"} data={data} />
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <Live />
  </NotionCustomBlock>,
)
