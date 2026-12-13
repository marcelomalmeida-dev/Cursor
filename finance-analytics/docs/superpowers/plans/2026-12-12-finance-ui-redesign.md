# Finance analytics UI redesign — Implementation Plan

> **For agentic workers:** Implement task-by-task. Commit after each task.

**Goal:** Brand the live finance-analytics block, folder tabs, spread filters, Resumo category drill-down, trailing 3/6/12 month chart (model A).

**Architecture:** Keep `usePeriodData` for the active filter. Add `useHorizonData` for trailing N months ending at the filter anchor. Pure SVG/CSS chart (no chart lib). Manifest unchanged → no rebind.

**Tech:** Existing Vite custom block, `@notionhq/custom-blocks`, pt-PT, Braun tokens from Marcelo Brand skill.

## File map

| File | Role |
| --- | --- |
| `blocks/.../types.ts` | `HorizonMonths`, `MonthBucket` |
| `blocks/.../period.ts` | `horizonAnchor`, `trailingHorizonRange`, month labels |
| `blocks/.../useHorizonData.ts` | Trailing-range load |
| `blocks/.../components/*` | FilterBar, TabNav, ResumoTab, CategoryTiles, MonthChart |
| `blocks/.../index.css` | Brand tokens + folder chrome |
| `test/period.test.ts` | Horizon helpers |

## Tasks

1. Period helpers + tests  
2. Brand CSS + FilterBar + TabNav  
3. Category tiles + Resumo KPIs  
4. Horizon hook + MonthChart  
5. Wire App, build, commit, deploy, tag, brief
