# Slottd architecture recommendation

Start with a responsive React and TypeScript website built with Vite. Store guest activity in IndexedDB, put catalog search behind a Cloudflare Worker, and add Supabase Auth and Postgres when users need recovery or a second device. The first release should answer one question quickly. After logging a few titles, do people come back to make more comparisons?

This assumes a small team comfortable with TypeScript, a noncommercial pilot, private libraries and separate rankings for movies, shows and albums. No launch requirement for app stores, background sync or public profiles is assumed. Revisit the choice if those priorities change.

## Choosing a client

**Web first** gives someone opening a shared link immediate access to search, logging and ranking. Standard HTML supports keyboard navigation, accessible buttons and browser history. Give each comparison two large tap targets plus skip and undo. Cache the application shell with a service worker so returning guests can rank saved titles offline. IndexedDB alone cannot load the website without a connection.

**Expo universal** becomes attractive if both stores are committed launch targets. [Expo supports web through React Native Web](https://docs.expo.dev/workflow/web/), and shared components can reduce duplicate UI work. Web-only DOM elements still need native equivalents. Budget for platform-specific storage, navigation and testing across three targets from day one.

**Separate Swift and Kotlin apps** offer direct platform integration but require two implementations alongside the website. For this pilot, a pair of choices and an ordered list provide little reason to carry that cost. Keep ranking, event validation and sync logic in plain TypeScript. A future Expo app can reuse those modules and substitute SQLite for IndexedDB. Plan to rebuild DOM screens and transfer guest history through account sync or file import.

## Guest data and account sync

Identify titles by provider, media type and provider ID. Rank shows at series level and albums by MusicBrainz release group so editions usually share a position. Give each viewing or listen its own ID. Repeat plays should leave the number of ranked titles unchanged.

Record each comparison with a unique event ID, both title keys, the choice and ranking algorithm version. Undo references the original event. Commit the event and pending upload together locally before confirming a save. Treat the ordered list as rebuildable from decisions and confirmed placements. [Browser storage can be evicted](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), so label guest data “On this device,” offer JSON export and restore, and surface failed writes.

On first sign-in, show the destination account and ask whether to merge local history. Upload in local order. In a Postgres transaction, deduplicate by account and event ID and assign a monotonically increasing sequence per account. Pull changes after the last acknowledged sequence and replay in server order. If the incoming placement depends on a stale list, preserve the draft and request review. Never silently overwrite a newer order. Isolate each account’s local data on sign-out.

Use email sign-in and [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) on every exposed table. Derive ownership from the authenticated session. Keep privileged keys out of clients. Purely local guests avoid creating [anonymous Auth accounts](https://supabase.com/docs/guides/auth/auth-anonymous) for casual visitors.

## Catalog access and operating cost

Expose narrow search and detail endpoints. Validate inputs, keep TMDB credentials in Worker secrets, throttle callers and combine identical in-flight requests. Store user decisions independently of catalog responses. Confirm retention and artwork rights before caching provider content. Keep saved rankings usable during outages and offer manual entry with later matching.

- [TMDB’s FAQ](https://developer.themoviedb.org/docs/faq) permits free noncommercial use with attribution. Include an approved logo and required notice in Credits. Confirm eligibility before any provider use, including a free pilot intended for future revenue.
- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) requires an identifying User-Agent and at most one call per second per application. Coordinate that limit across Worker instances through one shared queue. Use explicit search submission and reject excess demand promptly. At ten simultaneous distinct searches, the last could wait nine seconds even before network latency. Evaluate commercial service before wider rollout.

A low-traffic pilot could cost **$0 per month** within free allowances. [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) serves static assets free and meters Worker execution separately. [Supabase Free](https://supabase.com/pricing) includes a 500 MB database and 50,000 monthly active users but pauses after a week of inactivity. Budget from **$25 monthly** for Pro when continuity matters. Exclude domain, email delivery, licensing and usage overages from these estimates. Track database growth per comparison and album search wait time.

## Release checks

Unit-test deterministic replay, undo, repeat logs and duplicate imports. Test interrupted uploads, simultaneous edits and denied cross-account reads against Postgres. Use [Playwright mobile emulation](https://playwright.dev/docs/emulation) for guest onboarding through account merge. On real iOS Safari and Android Chrome, verify offline reopening, touch targets, screen reader labels, export and recovery after clearing storage. Require a restored library to reproduce the original rankings before inviting testers.
