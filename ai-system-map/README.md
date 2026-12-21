# AI system map

Notion Worker custom block. It shows how information moves through the Vault, and for any build, what fed it, who worked on it, which shared skills it ran through and where it shipped.

Read-only. Eight data sources: Memories, Skills, Lessons, Logs, Documents, Builds, Roadmap, and Posts (Posts Redes Sociais, optional: the block works without it).

## Views

**Build trace** (default). Pick a build. The workflow reads left to right:

1. Context: documents linked to the build, plus documents its logs link ("via logs").
2. Work: the build's logs, one lane per agent, newest first.
3. Junction: skills those logs used, and the lessons that correct them.
4. Delivery: stage, repo, live URL and roadmap items by phase. Done items with a PR or check in Verification / PR wire to the ship card.

Below the flow:

5. Junctions: every document or skill the build shares with other builds, wired to the builds on the other side. Click a build to trace it.
6. Timeline: logs, documents and roadmap targets by date, one row per agent.

It is drawn on the same schematic sheet as the system view: every block carries a reference designator (D documents, L logs, S skills, K lessons, B build, R roadmap), wires leave from a terminal on its header row with square corners and hops. Hovering a block lights its chain, upstream and downstream. Clicking selects it: the chain stays lit and an inspector shows its fields, what feeds it (In), what it feeds (Out), the builds it is shared with, and Open in Notion. Esc or Clear deselects. Lanes show 5 blocks, the rest behind "+n more".

For Junction (the Vault's own build), logs with no build and System = Docs & Vault are folded in, with a checkbox to turn that off.

**System schematic**: the whole Vault as an ERD drawn like an electrical schematic. Each database is a component (U1 to U8) and each property a pin: the key pin, relation terminals, the Agent or Source input, state fields with live counts. Relations are wired pin to pin with ERD marks (bar for one, crow's foot for many). Agents V1 to V4 drive one write bus that taps every Agent pin, with the orange junction where their work meets the Vault. Marcelo (V0) drives the certify rail. Soul, Skills and Memories loop back over the top to every agent on the dashed read rail. Builds drive output connectors J1 and up (repos, then live hosts). Wires that cross without connecting hop; joins get a dot. Hover a component to light its nets, click it for detail, click Builds to jump to its trace. A title block sits in the corner, as on a drawing sheet.

## Design

Marcelo Brand & Design System v1.2: Cabinet Grey and Panel Anthracite, Brushed Steel for inputs and junctions, Industrial Green for verified and live, Signal Orange only for faults and the hovered chain. Archivo for names, IBM Plex Sans for text and labels (sentence case), IBM Plex Mono only for log lines. The block follows Notion's light or dark theme but uses brand colours, not Notion's.

## Code

| File | Job |
|---|---|
| `src/index.ts` | Manifest, data sources, grants |
| `blocks/ai-system-map/src/useSystemData.ts` | Queries, relation parsing, last-good cache |
| `blocks/ai-system-map/src/trace.ts` | Pure trace logic: stages, edges, junctions, reach, timeline |
| `blocks/ai-system-map/src/Trace.tsx` | Build trace view |
| `blocks/ai-system-map/src/Wires.tsx` | Wire layer that measures cards by `data-key` |
| `blocks/ai-system-map/src/schematic.ts` | Pure schematic model, layout, orthogonal routing and hops |
| `blocks/ai-system-map/src/Schematic.tsx` | System schematic view (SVG) |
| `blocks/ai-system-map/src/graph.ts`, `Detail.tsx` | Node purposes and the detail panel |
| `blocks/ai-system-map/src/sample.ts` | Preview data shaped like the Vault |

## Develop

```bash
npm install
npm run check
npm test
npm run preview
```

Preview params: `?view=trace|schematic`, `?select=skill:sk-save` (trace), `?build=b-interlock` (sample ids are in `sample.ts`), `?hover=skill:sk-save`, `?theme=dark`, `?sel=skills`, `?hover=logs` (schematic).

## Deploy

From this folder. First deploy only: `ntn workers deploy --name ai-system-map`. Later updates: plain `ntn workers deploy`. Compare `ntn workers databases list` with the eight declared sources before you confirm.
