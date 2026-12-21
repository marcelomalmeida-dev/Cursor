# AI system map

Notion Worker custom block. It draws how the Vault moves information: sources, rules, memory, product, and deploy.

Read-only. Seven data sources: Memories, Skills, Lessons, Logs, Documents, Builds, Roadmap.

## Develop

```bash
npm install
npm run check
npm test
npm run preview
```

Preview query params: `?theme=dark`, `?view=trace&build=interlock`, `?view=system`.

## Deploy

Do not deploy until Marcelo asks. First deploy only:

```bash
ntn workers databases list
ntn workers deploy --name ai-system-map
```

Later updates are plain `ntn workers deploy` from this folder. Bind the seven databases on a test page and accept read access.
