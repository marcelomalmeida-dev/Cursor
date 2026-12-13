import { formatEuro, sum } from "../format"
import type { UnbudgetedCatAvg } from "../autoBudget"
import type { CategoryGoalRow } from "../useCategoryGoals"
import type { MonthBudgetRow } from "../useMonthBudgets"
import { GoalField } from "./GoalField"

type Props = {
  categories: CategoryGoalRow[]
  spentByName: Map<string, number>
  canEditGoals: boolean
  onGoalCommit: (
    row: CategoryGoalRow,
    next: number | null,
  ) => Promise<string | null>
  unbudgetedCats?: UnbudgetedCatAvg[]
  /** Spot-card budget tooltip line (orçamento · mode · inclui…). */
  budgetSummary?: string
  /** Month view only */
  monthBudget?: {
    key: string
    auto: number
    manual: number | null
    row: MonthBudgetRow | null
    canEdit: boolean
    onCommit: (next: number | null) => Promise<string | null>
  }
}

export function GoalsEditPanel({
  categories,
  spentByName,
  canEditGoals,
  onGoalCommit,
  unbudgetedCats = [],
  budgetSummary,
  monthBudget,
}: Props) {
  const goalsTotal = sum(
    categories.map((c) =>
      c.objectivoMensal != null && c.objectivoMensal > 0
        ? c.objectivoMensal
        : 0,
    ),
  )

  const avgDetail =
    unbudgetedCats.length > 0
      ? unbudgetedCats
          .map((c) => `${c.name} ~${formatEuro(c.avg)}/mês`)
          .join(" · ") + " (média 12 meses)"
      : null

  return (
    <div className="goals-panel">
      {!canEditGoals ? (
        <p className="goals-panel-note muted">Sem permissão para editar</p>
      ) : null}

      {budgetSummary ? (
        <p className="goals-panel-summary mono muted">{budgetSummary}</p>
      ) : null}

      {monthBudget ? (
        <div className="goals-panel-month">
          <div className="goals-panel-row head">
            <span>Orçamento do mês</span>
            <span className="mono muted">
              {monthBudget.manual != null ? "manual" : "auto"}
            </span>
          </div>
          {monthBudget.row ? (
            <>
              <GoalField
                label="Orçamento do mês"
                value={monthBudget.manual}
                disabled={!monthBudget.canEdit}
                onCommit={monthBudget.onCommit}
              />
              <p className="goals-panel-hint mono muted">
                automático: {formatEuro(monthBudget.auto)}
                {monthBudget.manual != null ? (
                  <>
                    {" · "}
                    <button
                      type="button"
                      className="linkish"
                      disabled={!monthBudget.canEdit}
                      onClick={() => void monthBudget.onCommit(null)}
                    >
                      Repor automático
                    </button>
                  </>
                ) : null}
              </p>
            </>
          ) : (
            <p className="goals-panel-note muted">
              Sem linha deste mês na DB Meses
            </p>
          )}
        </div>
      ) : null}

      <ul className="goals-panel-list">
        {categories.map((c) => (
          <li key={c.name} className="goals-panel-row">
            <div className="goals-panel-cat">
              <span className="goals-panel-cat-name">{c.name}</span>
              <span className="mono muted">
                {formatEuro(spentByName.get(c.name) ?? 0)}
              </span>
            </div>
            <GoalField
              label={`Objetivo mensal de ${c.name}`}
              value={c.objectivoMensal}
              disabled={!canEditGoals}
              onCommit={(next) => onGoalCommit(c, next)}
            />
          </li>
        ))}
      </ul>

      <p className="goals-panel-total mono">
        Total objetivos {formatEuro(goalsTotal)}
      </p>
      {avgDetail ? (
        <p className="goals-panel-avgs mono muted">{avgDetail}</p>
      ) : null}
    </div>
  )
}
