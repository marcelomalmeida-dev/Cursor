import { formatCount } from "../format"
import type { TabId } from "../types"

const TABS: { id: TabId; label: string }[] = [
  { id: "resumo", label: "Resumo" },
  { id: "categorias", label: "Categorias" },
]

type Props = {
  tab: TabId
  onChange: (tab: TabId) => void
  categoryCount?: number
}

export function TabNav({ tab, onChange, categoryCount }: Props) {
  return (
    <div className="rail-group">
      <p className="rail-group-kicker mono">Vista</p>
      <nav className="kind-filter" aria-label="Secções">
        {TABS.map((t) => {
          const count =
            t.id === "categorias" && categoryCount != null
              ? formatCount(categoryCount)
              : null
          return (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "kind active" : "kind"}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => onChange(t.id)}
            >
              <span>{t.label}</span>
              {count != null ? (
                <span className="kind-count mono">{count}</span>
              ) : null}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
