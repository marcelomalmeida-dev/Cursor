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
    <nav className="folder-tabs" aria-label="Secções">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={
            tab === t.id
              ? "folder-tab active"
              : t.stub
                ? "folder-tab stub"
                : "folder-tab"
          }
          aria-current={tab === t.id ? "page" : undefined}
          onClick={() => onChange(t.id)}
        >
          <span className="folder-tab-label">{t.label}</span>
          {t.stub ? <span className="folder-soon">em breve</span> : null}
        </button>
      ))}
    </nav>
  )
}
