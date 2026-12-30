# Slottd

**Pick three things you know. Decide which you prefer. See where the next one fits.**

## Run the local prototype

This mobile-first website uses React, TypeScript and Vite. Use Node 24 or newer and npm. The project was tested on Node 26.

1. Run `npm ci` to restore dependencies from the lockfile.
2. Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`.
3. Open [Slottd](http://127.0.0.1:5173/). Choose two or three familiar works, compare them, then add a fourth. Try a tie, skip, undo or pause. Open a ranked title to see its comparisons or place it again.

The tabs rank films, whole series and albums independently. **Browse** holds about 1,980 films, 1,540 shows and 940 albums, best known first. Searching also looks online, so nearly any title can be found. Filter by genre or decade, shuffle, or search by title, artist, director, creator or year. Use **Add manually** for missing works. The bookmark saves a title for later. **My rankings** opens the current tab's list, with the next unranked title always offered at the bottom. On a keyboard, use the arrow keys to choose, `=` to tie, `S` to skip and `U` to undo. The question mark in the header explains the controls and offers a per-tab reset with confirmation.

### Bring in Letterboxd

Export your data from Letterboxd on desktop, then choose **Import Letterboxd** in Movies and select the ZIP or one CSV. The file is read in the browser. The app shows every match before saving. Films missing from the built-in catalog are looked up on TMDB. A film dated a year or two apart is labeled **Close match**, since Letterboxd often uses the premiere year. Anything uncertain becomes a text-only entry. Star ratings are ignored. Imported films start unranked and never move existing placements. The [parser](src/letterboxd.ts) and [matching rules](src/importPlan.ts) are separate from the interface.

Picks, manual titles, unfinished comparisons and lists persist in localStorage for this browser and origin. Use the same address and port between visits. Clearing site data erases the library, so use **Back up** under My rankings to download all three tabs as one file. Restoring replaces the current lists after confirmation. Unfinished comparisons are not included. Other open windows update when a list changes. Accounts and sync are optional and stay hidden until you [connect a Supabase project](docs/ACCOUNTS.md). There are no analytics. The browsing catalog is a saved snapshot, and search is live. The [ranking module](src/ranking.ts) narrows the open positions in an ordered list, and the [library module](src/library.ts) preserves the previous state for undo or cancellation.

### Checks

- `npm test` exercises the insertion algorithm, ties, skips, undo, re-ranking, Letterboxd parsing and matching, filters and backups.
- `npm run build` type-checks the app and produces the static build in `dist/`.
- `npm run test:db` checks the account tables and access rules on a temporary local PostgreSQL, which it removes afterwards.
- `npm run test:e2e` runs Playwright against the local app, starting the server if needed. Account tests use a separate build with a stand-in for Supabase. It uses Google Chrome when installed under macOS Applications. Otherwise install Chromium with `npx playwright install chromium`.

### Longer lists

Once five titles are ranked, **Double-check** under My rankings asks about pairs a few places apart that were never compared directly. If your answer disagrees with the list, choose which title to move or leave both. It starts with titles held in place by the fewest answers, since that is where one wrong answer leaves them. [src/check.ts](src/check.ts) picks the pairs, and the [ranking analysis](docs/decision-budget.md) has the simulation.

Lists over ten titles can be searched or filtered by genre and decade. **Share** makes an image of the top ten, using the current filter, and copies it as text. It also saves movies as a CSV to import into a Letterboxd list, which keeps the order.

### Live search

Put a free [TMDB](https://www.themoviedb.org/settings/api) read access token in `.env.local` as `TMDB_READ_TOKEN` and restart. Without it, movies and shows still search the built-in catalog. Albums use MusicBrainz and need no key.

[server/catalog.ts](server/catalog.ts) is the only code that talks to the providers. It keeps the token private, remembers answers for a day and limits MusicBrainz to one request a second, as its rules require. Album searches usually take two to five seconds, longer when MusicBrainz is busy. The file takes a web `Request` and returns a `Response`. Vite runs it locally, and publishing the site will need a host that can run it too, with per-visitor limits added.

### Catalog, credits and terms

- **Movies and shows** come from [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB. Use is free while Slottd is noncommercial, with that notice and the logo shown under **How it works**. TMDB data may not be kept longer than six months, so run `python3 scripts/screen_catalog.py` before 30 June 2027 and at least twice a year. It takes about two minutes and never drops a title.
- **Albums** come from [MusicBrainz](https://musicbrainz.org), ordered with listener counts from [ListenBrainz](https://listenbrainz.org). Covers come from the [Cover Art Archive](https://coverartarchive.org). The first 24 use local fixtures from Wikipedia and the Cover Art Archive. [The rest](src/albumExtras.ts) were assembled once with manual corrections and have no refresh script.
- Artwork belongs to its rights holders. Album covers in particular are not cleared for public display, so check that before publishing. Manrope and DM Sans come from Fontsource and icons from Lucide.

If Slottd ever earns money, TMDB and MusicBrainz both need a commercial agreement first.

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
