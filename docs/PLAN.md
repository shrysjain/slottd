# Slottd development plan

**Recommendation** · Build a phone-first website with three independent tabs, **Movies**, **Shows** and **Music**. Start with whole films, whole series and albums. A visitor can turn three familiar works into a personal order before creating an account. The next time they finish something, they can log it immediately and decide where it belongs whenever they have time.

The product bet is that a person will trust a ranking they can explain and repair enough to keep adding to it. **The first real test is whether they choose to rank a fourth title.**

This plan records proposed choices as of 30 December 2026. It assumes a small team, private libraries, an English-language pilot with international titles, and no committed app-store deadline. Commercial intent, target countries, budget and whether listeners expect songs first are open. The pilot should resolve them before taking on licensing or platform commitments.

## 1 · Who would switch?

Start with people who log films, shows or music and have several favorites tied at the same rating. Let them keep their diary and friends elsewhere. The immediate job is answering “Which of these do I actually prefer?” and keeping that answer useful when the next title arrives.

[Letterboxd](https://apps.apple.com/us/app/letterboxd/id1054271011) and [Reprised](https://play.google.com/store/apps/details?id=app.reprised) give people reasons to log. [Beli](https://apps.apple.com/us/app/beli/id1478375386) makes the personal list a destination. The closest competitor is [BEST](https://apps.apple.com/us/app/best-rank-movies-games-tv/id6784783963), which already advertises head-to-head ranking in separate film, series, game and album lists. [Vibra](https://apps.apple.com/us/app/vibra-rank-movies-tv-music/id6801900073) advertises a combined ranking across media.

**Where Slottd can earn a place**

- **Speed.** A guest should reach a useful result from a link, including when their favorites are absent from the popular grid.
- **Trust.** Every placement shows its neighbors and the choices that actually happened. A user can undo, pause, tie or reconsider without disturbing the rest of the list.
- **Continuity.** A log can stand alone. Bring in history later without turning somebody's old stars into invented comparisons. Provide export and recovery before inviting people to invest in a long list.

These are hypotheses. The [market review](research/market.md) uses public descriptions. Before design lock, try the same tasks in BEST, Vibra and Podiums on available devices, recording search misses, decisions, signup barriers and the path to correct a mistaken tap. If Slottd cannot improve on a concrete frustration, revisit the audience before adding features.

## 2 · What the first release feels like

### First minute

Open directly to the selected tab. “Pick three movies you remember well.” Start with 12 suggestions drawn from popular, older and varied regional or genre selections. Keep search, “Show more” and “Skip setup” visible. Offer an editable locale. Selecting an item signals familiarity only. A visitor can proceed with fewer, switch tabs, or log one work without ranking.

For three choices, ask “Which do you prefer?” Suppose they choose *Arrival* over *Parasite*, then *Moonlight* over *Parasite*. One last question separates *Arrival* and *Moonlight*. If *Arrival* wins, show the actual list.

> **1** Arrival  
> **2** Moonlight  
> **3** Parasite
>
> You chose Moonlight over Parasite and Arrival over Moonlight.  
> **Adjust** · **Add another**

If *Parasite* had beaten *Moonlight*, two decisions would have been enough. Give the result immediately. Do not require an introduction carousel, taste survey, all three tabs, an account or notification permission. See [onboarding](research/onboarding.md).

### The fourth work and beyond

| Surface | Primary action | Required behavior |
|---|---|---|
| Library | Find or add a title | Three stable, linkable tabs with independent scroll and draft state. Ranked rows first, then an accessible route to unranked and saved items. |
| Search | Choose the right work | Show year, artist or original title. Keep selections after search. Distinguish an outage from zero results. Offer manual entry. |
| Detail | Log experience | “Log and rank”, “Log only” or “Save for later”. Repeat viewings and listens add history. One work keeps one place. Allow a show in progress to remain unranked. |
| Compare | Choose either work | Equal buttons with titles and identifying details. “Rank equally”, “Skip”, “Undo” and an exit. No existing rank, crowd average or popularity badge. |
| Placement | Check the result | Show the surrounding list, actual comparison history and “Place again”. If unfinished, save the remaining range outside the numbered list. |
| Library settings | Keep control | Browser-only state, export, restore, erase, credits and optional account backup when available. Explain which device or account is affected. |

**Out of scope for the first pilot** · Songs, episodes, seasons, books, games, public profiles, comments, public leaderboards, recommendation feeds, playback and AI summaries. An optional private note is the first candidate if people say the list loses the reason behind a choice.

## 3 · Ranking decision

Use **binary insertion** within each person's list for a single medium. Compare a new work with one from the middle third, varied so the same titles do not open every placement, then narrow the remaining positions. Keep the existing works in their relative order. Offer a break after three answered questions on larger lists and an exit at any time. Three answers never guarantee an exact place in a large library.

| Option | Decision |
|---|---|
| Guided insertion | First pilot. Fast to explain, easy to undo and stable for previously ranked items. Sensitive to an early mistake. |
| Regularized Bradley–Terry | Research alternative for inconsistent or repeated judgments. Test offline against fresh choices before allowing global reorder. |
| Online Elo | Defer. The sequence and step size can change the outcome and unrelated items can appear to move. |
| Z-scores | Skip for ordering. Standardizing an existing set of numbers preserves its order when the spread is positive. It cannot supply missing preferences. |
| Stars and manual sorting | Study controls. Manual adjustments may become a useful escape hatch if users repeatedly fight the comparisons. |

**Fairness here means control over the inputs.** Keep popularity in the picker. Randomize sides and first pairs. Never use imported stars, completion frequency or someone else's preferences to fill gaps. A tie creates a shared place, displayed as 1, 2, 2, 4. A skip leaves both works unchanged. Give tied groups a clear identity and a split action. Show a direct choice separately from a relation inferred through other works. Avoid decimal scores, percentiles and invented confidence percentages.

For 20 ranked works, the next placement needs at most six decisive choices, usually four or five. For 100 it needs at most eight, usually about seven. See the [worked examples and error analysis](decision-budget.md) and [model research](research/ranking.md). A person may genuinely disagree with their past self. Replacing an opinion should be as easy as adding a new one.

## 4 · A design that belongs to the product

**The signature is the gap in the list.** When the last comparison resolves a position, the two neighboring rows part and the new title slips between them. A short yellow marker and the words “Placed 4th” identify the change. Show the final state immediately with reduced motion. Keep it interruptible and test 180–260 ms. Repeated comparisons need no celebration.

Use a single clear list with aligned rank numerals and real titles. On compact screens keep search and the three media links above the list. Stack comparison buttons when titles or zoom need the space. At wider widths let the list and detail pane share the screen. Avoid advertising heroes, dashboard tiles, decorative statistics, floating gradients and stacked cards. Album squares and portrait posters should retain their natural proportions. Missing artwork gets an intentional title treatment in the same space.

**Starting visual choices to test** · Use system UI type at 17 CSS px equivalent for titles, 15 for secondary labels and 26 for section headings, with relative units, tabular rank numerals and a condensed display cut only if it improves recognition. Set row spacing by content, with 44 × 44 CSS px touch targets. Proposed color pairs below use calculated WCAG contrast against their respective surfaces.

| Role | Light on #F6F7F9 | Dark on #15181E |
|---|---|---|
| Text | #171B23 · 16.09 to 1 | #F4F6FA · 16.43 to 1 |
| Secondary | #505967 · 6.61 to 1 | #B6BECE · 9.52 to 1 |
| Link and focus | #334AB0 · 7.13 to 1 | #AEBDFF · 9.75 to 1 |

Use #171B23 on movement marker #FFDC47 (12.80 to 1). Yellow alone against the light background is only 1.26 to 1. Never depend on that edge for meaning. Pair selection with a check and accessible state.

The [Apple onboarding guidance](https://developer.apple.com/design/human-interface-guidelines/onboarding) favors learning by doing. Apply that principle to the web alongside [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Test keyboard-only use, VoiceOver, TalkBack, high contrast, reduced motion, 200% text and 320 CSS px reflow. Inspect long names, identical names, mixed scripts, missing images and 500-row lists on actual phones. Remove anything whose only purpose is filling space. The [design critique](research/design.md) gives the screen-by-screen checklist. These are targets, pending a prototype.

## 5 · Catalog strategy

Use one interface for search, details, starter selections and provider attribution. Each adapter declares which fields and images the product may display, retain and export. The app owns its work identifiers and the person's decisions. Keep vendor IDs in a separate mapping where allowed. Title-only matching is unsafe for remakes and reissues.

| Tab | First source and unit | Main risk and fallback |
|---|---|---|
| Movies | TMDB movie ID | Remakes, translations and image rights. Show original title and year. Keep a manual work available. |
| Shows | TMDB TV ID for the series | Never confuse a film and series with the same numeric ID. Label production origin accurately. Evaluate TVmaze or licensed TheTVDB separately if needed. |
| Music | MusicBrainz release group for the album | Collapse editions where appropriate. Preserve artist credits and distinguish re-recordings. Use title-and-artist tiles while securing image rights. |

**Resolve rights before integrating data.** [TMDB](https://developer.themoviedb.org/docs/faq) requires attribution for free noncommercial use. A free beta may still have a commercial purpose. Confirm eligibility, ID retention, image display, cache windows, attribution, export and deletion terms before using the provider. Include the approved logo and exact notice in Credits. The full agreement has not been verified. Use manually prepared, permitted fixtures for early testing.

[MusicBrainz core data](https://musicbrainz.org/doc/About/Data_License) has different terms from supplementary fields, live feeds, [hosted access](https://musicbrainz.org/doc/MusicBrainz_API) and [artwork](https://coverartarchive.org/). A public API limited to one request per second across the app cannot sustain search-as-you-type. Start with explicit submit, shared rate limiting, request coalescing and a small prepared starter pool. Benchmark a permitted local index or contracted service before increasing traffic. Avoid dependencies on streaming subscriptions. Confirm terms for anticipated revenue with [MetaBrainz](https://metabrainz.org/supporters/account-type).

**Proposed search tests** · For every launch locale, prepare 20 film and 20 series queries plus 100 album queries. Include popular, older, international, ambiguous, misspelled and niche examples. Require the desired item among the first five for at least 18/20 in each screen tab and 90/100 albums. Test a burst of ten distinct searches and report 95th-percentile latency at expected load. Aim for two seconds. Separate missing records from ranking misses. A failed benchmark triggers an indexing, provider or capacity decision before invites. Manual entries keep a library usable during an outage.

Read the [movie and show](research/screen.md) and [music](research/music.md) briefs for provider alternatives. [Imports](research/expansion.md) start later with a local Letterboxd watched-file preview and confirmed matches. Never make ranking hundreds of imports a setup requirement.

## 6 · Implementation boundaries

Choose **React, TypeScript and Vite** on responsive web, IndexedDB for guest history and a Cloudflare Worker for catalog access. Add Supabase Auth and Postgres for optional sync once the private loop works. No separate native client initially. If app stores are a launch requirement, reconsider Expo before building screens. Keep the ranking and validation modules framework-independent either way. See [stack tradeoffs and costs](research/architecture.md).

| Record | Required responsibility |
|---|---|
| Work and source mapping | Stable internal ID, medium, permitted attributes and provider-specific keys. Preserve links and comparisons through merges. |
| Library entry and log | One entry per owner and work. Separate dated events for replays. Allow known works without invented dates. |
| Comparison | Unique event ID, medium, both work or group references, displayed order, answer, revision, time and any undo reference. Keep skips out of wins. |
| Placement and draft | Versioned ordered groups, direct boundaries, pending work and base revision. Record a confirmed placement so future algorithm changes cannot silently rewrite history. |
| Sync state | Device event IDs, server sequence and acknowledgement cursor. Enforce owner isolation and idempotent writes. |

**Save path.** Commit the answer and draft update locally in one transaction before showing success. On failure preserve the visible choice and offer retry. A guest gets a clear browser-only warning, export, restore and local erase. Cache the application shell only when offline reopening has been tested. Never promise durable backup from browser storage alone.

**Sync path.** Show the destination account, preview the merge and preserve guest data until acknowledgement. Reject stale placements for review, including a concurrent edit on a second device. Derive the owner on the server. Enforce [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), test two-account isolation and remove local account data on sign-out. Keep provider credentials server-side. Disable third-party session replay. Exclude searches, titles and individual preferences from analytics and request logs. Support deletion and export before opening account signup.

**Cost assumptions.** A low-traffic, eligible pilot might fit [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) and [Supabase](https://supabase.com/pricing) free allowances. Supabase Free can pause after inactivity. Budget from $25/month for Pro if needed. MetaBrainz lists public startup support from $100/month at Bronze. These are separate example costs, not a total. Domain, email, index hosting, recruitment, provider contracts and artwork remain unpriced. Resolve provider terms first, since they could dominate hosting.

## 7 · Delivery order

Indicative effort for one experienced full-stack builder with parallel research and review help. Estimates are working days, excluding external approvals, participant scheduling, observation windows and redesign. No time has been committed.

| Stage | Work and dependencies | Exit condition |
|---|---|---|
| A · Validate the premise, 3–5 days | Confirm audience, album scope and commercial intent. Review competitors hands-on. Prepare permitted fixtures, study materials and three comparable low-fidelity flows. Start rights review in parallel. | Testers can attempt the same task with comparisons, stars and manual order. Rights questions have named owners. |
| B · Test the interaction, 3–5 days | Run the moderated study below. Observe selection, reasons for skipping, repair and voluntary fourth entry. | Pass the study criteria or revise the weakest step and retest before building infrastructure. |
| C · Build one complete path, 5–8 days | Agree on work identity, event and placement contracts. Build Movies with fixture search, guest save, comparison, result, undo, pause and resume. | All six initial orders, ties, storage failure, reload and recovery pass. A real phone can complete the path without coaching. |
| D · Connect three catalogs, 6–10 days | After rights clearance, connect film and series search, album search and fallback tiles. Extend the proven path to all three tabs. Test locale, editions and availability. | Coverage and latency tests pass. Cross-medium IDs stay distinct. Provider outage leaves existing lists intact. |
| E · Private pilot, 4–7 days | Add export and restore, offline shell if ready, opt-in measurement, privacy controls and accessibility checks. Validate rollback using a restored library. | No known data-loss, privacy or blocking accessibility defects. Start the 60-person cohort and observe for seven days. |
| F · After evidence, 5–10 days per substantial feature | Prioritize account recovery, then Letterboxd import, based on actual blockers. Test a larger library before sharing or native work. | A duplicate upload, stale edit, account change, deletion and failed migration each have a tested outcome. |

**Parallel ownership after approval** · Use subagents for isolated work with a single integrator. Codex can own deterministic ranking and migration tests, Codex Business can work on catalog contracts and storage, Claude can critique flows and copy, and Antigravity can independently exercise search and edge cases. Freeze shared examples and event semantics before splitting implementation. Integrate one vertical path first. Keep a separate sidebar thread only when the user intends to follow up on that work directly.

## 8 · Decide whether to continue

Run the [study script](research/validation.md) with **18 adults**, six per medium. Counterbalance the three methods and let participants stop. The proposed threshold is 14/18 reaching a three-work order unaided and 10/18 voluntarily adding a fourth by comparison. Inspect the reasons if stars or manual sorting win. Recruitment must include occasional loggers and people who use accessibility features.

For a **60-person consenting beta**, count every first open, including abandoned attempts. Proposed minimums are 45 choosing three familiar works, 36 reaching a first list in the first visit, and 12 reaching that list and logging another work 24–168 hours after first open without reminders. Record time to first list, skip, undo, correction and voluntary second-tab use. Use only study identifiers, milestones and coarse timing. Delete raw study data within 30 days after close.

- **Low recognition** calls for fixing search, edition matching or the starter pool.
- **High recognition and low completion** calls for shortening the exercise and testing clearer tie and skip controls.
- **Completion without a fourth entry** calls for revisiting the comparison method and its value.
- **Fourth entries without return visits** call for interviews around real viewing and listening occasions. Check different consumption rhythms before treating a seven-day miss as permanent churn.
- **Healthy return use but frequent corrections** warrants testing a statistical approach at equal effort. Never silently refit a user's list.

These are pilot decision rules. The samples cannot establish population demand or a causal retention benefit. If they pass, measure four-week use, behavior on lists over 20 items and willingness to bring in existing history before funding a social network or native clients.

**First next step after planning** · Run Stage A with a small set of recognizable titles and real alternatives. The highest-value question is whether someone who just ranked three works wants to add one more.
