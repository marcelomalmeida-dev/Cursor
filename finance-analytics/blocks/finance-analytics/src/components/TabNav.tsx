import type { TabId } from "../types"

const TABS: { id: TabId; label: string; stub?: boolean }[] = [
  { id: "resumo", label: "Resumo" },
  { id: "categorias", label: "Categorias" },
  { id: "investimentos", label: "Investimentos", stub: true },
  { id: "contas", label: "Contas", stub: true },
  { id: "objectivos", label: "Objectivos", stub: true },
]

type Props = {
  tab: TabId
  onChange: (tab: TabId) => void
}

export function TabNav({ tab, onChange }: Props) {
  return (
    <nav className="tab-nav" aria-label="Secções">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={tab === t.id ? "tab active" : "tab"}
          aria-current={tab === t.id ? "page" : undefined}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.stub ? <span className="stub-dot" title="Em breve" /> : null}
        </button>
      ))}
    </nav>
  )
}
