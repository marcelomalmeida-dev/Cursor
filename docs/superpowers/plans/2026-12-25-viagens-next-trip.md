# Próxima viagem (next-trip) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One custom block that opens on the next trip and says what to do about it, replacing three pages that each showed a slice.

**Architecture:** Pure rules live in `viagens/shared/` and are tested with node:test. A new block, `viagens/blocks/next-trip`, renders them; one hook owns the live subscriptions and writes. New manifest key `nextTrip`, so the bindings of the three deployed blocks are not touched.

**Tech Stack:** `@notionhq/workers`, `@notionhq/custom-blocks` 0.10, React 19, Vite 8, TypeScript 7, node:test.

**Spec:** the decisions below, agreed with Marcelo on 25 Dec 2026.

## Spec

1. Opens on the next trip. A strip on top switches between trips with dates that have not ended. Inside a trip's own page the block opens on that trip.
2. What leads depends on the date. More than 14 days out: what is missing. 14 days or less: the day plan. During: today and tonight's stay.
3. A trip is complete when there is transport on the first and last day, a stay for every night, the number of people is set and nothing is left to pay. No places planned is a soft hint, never a gap.
4. Transport, stays and places are added from the page, already linked to the trip. Places move between days.
5. Costs show three numbers: total, left to pay, per person. The split opens on click. People are set there.
6. In a day, timed and confirmed places come first. Ideas are folded under them.
7. The map is small and shows only this trip.
8. Closed "Ideias" (trips without dates plus open Wishlist rows, each name once), then closed "Passadas" with the map of every place.
9. Wide main column plus narrow side column. One column on a phone, with the map last.

## Global Constraints

- UI in pt-PT (AO). Type sizes 13/15/17/21/28 only. Touch targets 44px. No shadows, gradients, emojis, panel inside panel.
- Orange only on the lamp or word of something to act on. Buttons are ink. State always has a word beside the colour.
- Works at 1280, 390 and 320 px, light and dark, keyboard only.
- At most 4 live subscriptions. 999 rows is the cap; `hasMore` is shown as a warning. An error with no rows is "sem sinal", never "nothing there".
- A create that errors may still have saved: say so, never retry on its own.
- The repo is public: sample data has no real bookings, prices, addresses or people.
- The three existing blocks keep their manifests and behaviour.

## Review Focus

1. A source fails to load: the block must not claim that nothing is booked.
2. A transport row with no date (every row created before the Data column): not counted, but named, with a way to open it.
3. A one-day trip: no nights and one transport gap, not two.
4. An overpaid row must not hide what is owed on another.
5. A day with 25 ideas and 3 confirmed places stays readable; a place dated outside the trip is still reachable.

---

### Task 1: Trip rules

**Files:** create `viagens/shared/nextTrip.ts`, test `viagens/test/next-trip.test.ts`.

**Interfaces — Produces:**
- `type Trip = { id; title; start; end; people: number|null; lat: number|null; lon: number|null }`
- `type TransportRow = { id; name; kind: string|null; start: string|null; end: string|null; cost: number|null; paid: number|null }`
- `type Wish = { id; name; status: string|null; start: string|null; end: string|null; flights: number|null; stay: number|null; tripIds: string[] }`
- `splitTrips(trips, today): { upcoming; past; undated }`, `pickTrip(split, containingId, chosenId): Trip|null`
- `leadOf(trip, today): "missing"|"days"|"today"|"done"`
- `tripGaps({ trip, stays, transports, today }): Gap[]`, `Gap = {kind:"transport-out"|"transport-back", day} | {kind:"nights", from, to, nights} | {kind:"people"} | {kind:"pay", amount}`
- `undatedTransports(transports): TransportRow[]`
- `costSummary({ stays, transports, places, people }): { total; left; perPerson; parts: {transport; stay; places} }`
- `ideaList(undated, wishes, trips): Idea[]`

- [ ] Failing tests for each rule in the spec and Review Focus 2–4; run `npm test`, see them fail on the missing module.
- [ ] Implement; `npm test` passes. Commit.

### Task 2: Day plan

**Files:** create `viagens/shared/dayPlan.ts`, test `viagens/test/day-plan.test.ts`.

**Interfaces — Produces:** `dayPlans({ trip, places, stays, transports }): { days: DayPlan[]; loose: PlaceCard[] }`, `DayPlan = { day; items: DayItem[]; ideas: PlaceCard[]; night: StayRow|null }`, `DayItem = {kind:"transport"|"check-in"|"check-out"|"place", id, time, name, …row}`.

- [ ] Failing tests: timed order across kinds, untimed confirmed after timed, untimed ideas folded, out-of-trip dates in `loose`, last day has no night. See them fail.
- [ ] Implement; pass. Commit.

### Task 3: What a form writes

**Files:** create `viagens/shared/tripDrafts.ts`, test `viagens/test/trip-drafts.test.ts`.

**Interfaces — Produces:** `parseAmount(text): number|null|"invalid"`, `dateValue(day, time, endDay, endTime, timeZone)`, `transportProps`, `stayProps`, `placeProps` (draft, tripId → property writes, empty fields left out), `draftError(kind, draft): string|null`.

- [ ] Failing tests with pt-PT amounts ("1.234,50"), timed and all-day dates, relation to the trip, checkout before check-in refused. See them fail.
- [ ] Implement; pass. Commit.

### Task 4: The page

**Files:** create `viagens/blocks/next-trip/**`; move `MapView` and its styles to `viagens/shared/` with an opt-out for wheel zoom (default unchanged).

- [ ] Build with invented sample trips: far and empty, far and half planned, 10 days out and busy, ongoing, one with no signal, none upcoming.
- [ ] `npm run check` and `npx vite build` pass. Commit.

### Task 5: Live data and deploy notes

**Files:** create `viagens/blocks/next-trip/src/useNextTrip.ts`; modify `viagens/src/index.ts`, `package.json`, `README.md`.

- [ ] Four live subscriptions (Destinos plus three for the open trip); Wishlist and all places read once, when needed.
- [ ] Manifest `nextTrip` with `page.read`, `page.insert` on Estadias, Transportes and Locais, `page.update` on Locais and Destinos, the tile origin.
- [ ] `npm run check`, `npm test`, all four `vite build` pass. Commit.

### Task 6: Look at it

- [ ] Every scenario at 1280, 390 and 320 px in light and dark: no horizontal overflow, nothing under 13px, targets 44px, tab order works, add/move/tick/people work by keyboard. Fix what fails. Commit.

## Addendum, 25 Dec 2026: one place for all travel

Asked after the first version went live. The closed "Ideias" and "Passadas" lists become full views next to the open trip.

- Three views with counts: Próximas, Wishlist, Passadas. The block still opens on the next trip.
- Wishlist rows are options and are never merged. An undated Destino with the same name is not listed twice. A total shows only when flights and stay are both known.
- "Marcar viagem" writes the Destino first, then the link from the wish. If only the link fails, the page says so and does not offer to create the trip again. The wish keeps its Estado.
- A trip with a single date shows no day count. Costs in Passadas are what was recorded, not an estimate.
- Only the open view is live: at most four subscriptions. Passadas reads the three full databases on each visit.
- Times arrive with a zone and are turned into the reader's clock before use.

## Addendum: reads like a travel app (25 Dec, 23:44)

- Trips are photos with text. Cover order: page cover, first place photo, map, plain panel.
- Nothing about a trip is folded except days that have gone by. Replaces "ideas folded per day" and "costs split on click".
- Reviewed against the ten rules in the Notion document "How to unslop your UI": no help text that repeats a label, no state on every row, whole rows and cards open, skeletons shaped like the content, space kept for photos.

## Addendum: a trip board (26 Dec, 00:10)

- One board replaces the "what's missing" list and the day list: a column per day, stays spanning nights, places as photo cards. The order no longer changes with how close the trip is; during the trip the board scrolls to today.
- A missing outbound, return or night is a dashed slot in its place on the board. A half-day offset puts a stay between two days.
- Bookings that fall outside the trip or have no date go under "Por agendar" so they are never hidden.
- Photo and map share the top. Costs are a total and one bar, hidden at zero.

## Addendum: views by type of place (26 Dec, 00:56)

- Above the board: "Dias" (the default) and one view per `Categoria` the trip has, with its count. Comida is shown as Restauração. Types with no places are not offered.
- A view shows only those places, dated ones first, and the map shows the same ones. Untyped places go under "Outros".
- The place form gained "Tipo". Adding from a view fills it in. `categoria` was already bound, so nothing needs rebinding.

## Addendum: one travel hub (26 Dec, 11:24)

- Trip header, Itinerary board and Places map are gone from the code and the worker. One block stays, named "Travel hub". Its key is still `nextTrip`, so the placed block keeps working.
- "Hoje" is the first view from the day before departure to the last day: next thing with its time, rest of the day, tonight's stay, up to three saved places to eat within 2 km. Something counts as over at its end, or an hour after it starts. Things with no time hold the day open until 20:00. Train passes with no time come last.
- Times are read on the clock they were saved with. Typed times: the way out is Portuguese time, the rest is the destination's.
- The total names the bookings with no price. Places with no price are not counted as missing, since most are free or unknown.
- Restauração filters by `Cozinha`. Directions open Google Maps. Both need the new manifest: bind `cozinha`, approve `www.google.com`.
- Every action is a visible button. Nothing waits for a hover.
