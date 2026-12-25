import "@notionhq/custom-blocks/nds.css"
import "@notionhq/custom-blocks/scrollbars.css"
import { NotionCustomBlock, useContainingPage, useContrastMode, useTheme } from "@notionhq/custom-blocks/react"
import ReactDOM from "react-dom/client"
import { App } from "./App.tsx"
import { emptyBoard, useBoard } from "./useBoard.ts"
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

function LivePage({ page }: { page: Parameters<typeof useBoard>[0] }) {
  const theme = useTheme()
  const contrast = useContrastMode()
  const board = useBoard(page)
  return (
    <App
      theme={theme === "dark" ? "dark" : "light"}
      contrast={contrast}
      data={board.data}
      error={board.error}
      onMove={(id, day) => {
        void board.move(id, day)
      }}
      onVisit={(id, visited) => {
        void board.visit(id, visited)
      }}
    />
  )
}

function Live() {
  const theme = useTheme()
  const contrast = useContrastMode()
  const containing = useContainingPage()
  if (containing.status === "success" && containing.type === "page") {
    return <LivePage page={containing.page} />
  }
  const data =
    containing.status === "loading"
      ? emptyBoard
      : {
          trip: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
          places: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
          areas: { rows: [], total: 0, capped: false, hasMore: false, status: "no-signal" as const },
        }
  return <App theme={theme === "dark" ? "dark" : "light"} contrast={contrast} data={data} />
}

const root = document.getElementById("root")
if (!root) throw new Error("Missing #root element")

ReactDOM.createRoot(root).render(
  <NotionCustomBlock>
    <Live />
  </NotionCustomBlock>,
)
