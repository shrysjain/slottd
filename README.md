# Slottd

**Pick three things you know. Decide which you prefer. See where the next one fits.**

## Run the local prototype

This mobile-first website uses React, TypeScript and Vite. Use Node 24 or newer and npm. The project was tested on Node 26.

1. Run `npm ci` to restore dependencies from the lockfile.
2. Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`.
3. Open [Slottd](http://127.0.0.1:5173/). Choose two or three familiar works, compare them, then add a fourth. Try a tie, skip, undo or pause. Open a ranked title to see its comparisons or place it again.

The tabs rank films, whole series and albums independently. **Browse** holds about 1,240 films, 1,170 shows and 940 albums, loading more as you scroll. Filter by genre or decade, shuffle, or search by title, artist, director, creator or year. Use **Add manually** for missing works. The bookmark saves a title for later. **My rankings** opens the current tab's list, with the next unranked title always offered at the bottom. On a keyboard, use the arrow keys to choose, `=` to tie, `S` to skip and `U` to undo. The question mark in the header explains the controls and offers a per-tab reset with confirmation.

### Bring in Letterboxd

Export your data from Letterboxd on desktop, then choose **Import Letterboxd** in Movies and select the ZIP or one CSV. The file is read in the browser. The app shows every match before saving. Films without a match become text-only entries. A title that is one year off is labeled **Close match**, since catalogs disagree on release years. Star ratings are ignored. Imported films start unranked and never move existing placements. The [parser](src/letterboxd.ts) and [matching rules](src/importPlan.ts) are separate from the interface.

Picks, manual titles, unfinished comparisons and lists persist in localStorage for this browser and origin. Use the same address and port between visits. Clearing site data erases the library, so use **Back up** under My rankings to download all three tabs as one file. Restoring replaces the current lists after confirmation. Unfinished comparisons are not included. Other open windows update when a list changes. Accounts and sync are optional and stay hidden until you [connect a Supabase project](docs/ACCOUNTS.md). There are no analytics. The catalog is a saved snapshot. The [ranking module](src/ranking.ts) narrows the open positions in an ordered list, and the [library module](src/library.ts) preserves the previous state for undo or cancellation.

### Checks

- `npm test` exercises the insertion algorithm, ties, skips, undo, re-ranking, Letterboxd parsing and matching, filters and backups.
- `npm run build` type-checks the app and produces the static build in `dist/`.
- `npm run test:db` checks the account tables and access rules on a temporary local PostgreSQL, which it removes afterwards.
- `npm run test:e2e` runs Playwright against the local app, starting the server if needed. Account tests use a separate build with a stand-in for Supabase. It uses Google Chrome when installed under macOS Applications. Otherwise install Chromium with `npx playwright install chromium`.

### Fixture credits and scope

Each tab opens with 24 hand-picked works whose artwork is stored locally. [Movies and shows](src/screen.ts) use poster fixtures from MetaHub. [Albums](src/albums.ts) use cover fixtures from Wikipedia and Cover Art Archive. Each entry includes an artwork source.

The rest of the catalog is a snapshot whose artwork loads from external hosts, so those covers need a connection. [Films and shows](src/screenExtras.ts) come from Cinemeta's popular feeds. Refresh them with `python3 scripts/screen_catalog.py`, which keeps existing entries so saved rankings stay intact. [Albums](src/albumExtras.ts) come from ListenBrainz listening statistics joined to Wikidata years and genres. That file was assembled once with manual corrections and has no refresh script.

Artwork belongs to its respective rights holders. Keep this prototype private until display and redistribution rights are confirmed or the fixtures are replaced. Manrope and DM Sans come from Fontsource and icons from Lucide.

## Research and proposed development plan · 30 December 2026

Start with the [development plan](docs/PLAN.md). It resolves the tradeoffs across nine research tracks. The [ranking analysis](docs/decision-budget.md) works through the question count, mistakes and recovery. The research briefs below give the evidence, alternatives and test protocols.

| Question | Research |
|---|---|
| Why use Slottd if you already log media elsewhere? | [Competitors and switching](docs/research/market.md) |
| What happens from the first tap to the fourth title? | [Onboarding](docs/research/onboarding.md) |
| What makes the interface feel like Slottd? | [Design and accessibility](docs/research/design.md) |
| How should ties, mistakes and changing tastes work? | [Ranking methods](docs/research/ranking.md) |
| Can users find the right movie or show? | [Screen catalogs](docs/research/screen.md) |
| What about editions, streaming platforms and artwork? | [Music](docs/research/music.md) |
| How should a guest library become portable? | [Architecture and costs](docs/research/architecture.md) |
| What can we import or add later? | [Imports, books and games](docs/research/expansion.md) |
| How will we know people want this? | [Study script and beta criteria](docs/research/validation.md) |

The research describes the proposal before prototyping. No participant studies, live catalog benchmarks, physical-device testing or commercial rights clearance have taken place.
