# finance-analytics

Notion Worker custom block for Marcelo’s Finance Dashboard.

**Smallest ship (v0.1):** period filter (mês / trimestre / ano / intervalo) + tabs **Resumo** and **Categorias** (entradas/saídas). Investimentos, Contas and Objectivos are stubs.

## Gates

```bash
ntn workers availability --json
# expect workersAvailability=enabled, canCreateWorker=true, customBlocksAvailability=enabled
```

## Develop

```bash
pnpm install   # or npm install
pnpm check
pnpm test:period
ntn workers customblocks dev
```

## Deploy (only when Marcelo asks)

```bash
ntn workers deploy --name finance-analytics
# then bind Gastos + Entradas on an instance — do not put on Finance Dashboard until asked
```

## Bindings

| Key | Database |
| --- | --- |
| `gastos` | Gastos (`Descrição`, `Valor`, `Data`, `Categoria`) |
| `entradas` | Entradas (`Descrição`, `Valor`, `Data`, `Fonte`) |

Wide ranges month-chunk Gastos (999 row cap). No new Notion schemas. Read-mostly.

## Docs

Project brief: Notion Custom Blocks project store → `docs/finance-dashboard-custom-block.md`

## Repository note

Temporarily hosted under `marcelomalmeida-dev/Cursor` (`finance-analytics/`) because the cloud agent token could not create a standalone repo. Prefer splitting to `marcelomalmeida-dev/finance-analytics` when convenient.
