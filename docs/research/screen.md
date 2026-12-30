# Slottd movie and show catalogs

**Recommendation** — Pilot TMDB v3 for Movies and Shows, subject to the rights checks below. One provider supports both title search and popular picks, so Slottd can test how quickly someone finds three familiar works without reconciling two catalogs. Rank individual films and whole series in separate lists. Leave seasons, episodes and collections out of the pilot.

## Finding familiar titles

Start each tab with one page of [popular movies](https://developer.themoviedb.org/reference/movie-popular-list) or [popular shows](https://developer.themoviedb.org/reference/tv-series-popular-list). Remove duplicates, already logged items and future premieres. Keep search visible. Mix in older releases if users skip most suggestions. TMDB distinguishes [popularity from daily or weekly trends](https://developer.themoviedb.org/docs/popularity-and-trending). Use those signals only for discovery. Hide provider scores during comparisons and derive personal order exclusively from the user's choices.

Send the selected language, such as `es-MX`, to both tabs. Movie search accepts a separate [region](https://developer.themoviedb.org/docs/region-support) for release dates and falls back to the primary date. Movie popularity also accepts region. TV popularity offers only language and page. Label it “Popular on TMDB.” For a separate “From Mexico” row, [TV Discover](https://developer.themoviedb.org/reference/discover-tv) supports `with_origin_country=MX`. Production origin alone says nothing about local viewership.

Use [movie search](https://developer.themoviedb.org/reference/search-movie) and [TV search](https://developer.themoviedb.org/reference/search-tv) with `include_adult=false`. Both support original, translated and alternate names. Show localized title, original title when different, and release or premiere year. Offer `primary_release_year` for films and `first_air_date_year` for series. TV's broader `year` can match later episodes. Fetch [details](https://developer.themoviedb.org/docs/search-and-query-for-details) on selection or to disambiguate similar results.

Assign each work a Slottd ID. Map each unique `(provider, media type, provider ID)` to one work. A localized title change must preserve comparison history. For imports, [resolve an IMDb ID](https://developer.themoviedb.org/reference/find-by-id) and check the returned type. Require confirmation for ambiguous matches. Never merge on title alone.

## Rights and reliability gates

1. **Before provider use**, verify the applicable agreement. [TMDB's FAQ](https://developer.themoviedb.org/docs/faq) allows free attributed noncommercial use and classifies projects primarily intended to earn their owner revenue as commercial. Obtain a commercial license and quote if that describes Slottd, even during a free beta. The FAQ promises no SLA.
2. **Before display**, add an approved, unmodified TMDB logo subordinate to Slottd branding in About or Credits. Display the [required notice](https://developer.themoviedb.org/docs/faq) prominently there.

   > This product uses the TMDB API but is not endorsed or certified by TMDB.

3. **Before storage or sharing**, confirm permitted ID retention, metadata refresh intervals, poster display, rehosting, exports, share cards and deletion duties. The full API terms could not be verified in this review. TMDB disclaims image ownership. Its [image guide](https://developer.themoviedb.org/docs/image-basics) explains URL construction from configuration, size and path without establishing cache rights. Disable persistent provider caches and poster exports pending clearance. Use title cards for unavailable art. [Poster fallback](https://developer.themoviedb.org/docs/image-languages) can select another language.
4. **Before traffic**, keep the [bearer token](https://developer.themoviedb.org/docs/authentication-application) server-side. Debounce search, discard late responses and back off on HTTP 429. TMDB describes [roughly 40 requests per second](https://developer.themoviedb.org/docs/rate-limiting) as a changeable upper limit.

## Alternatives

Treat a provider switch as a migration. Where permitted, use [movie](https://developer.themoviedb.org/reference/movie-external-ids) and [series external IDs](https://developer.themoviedb.org/reference/tv-series-external-ids) to match records through IMDb or Wikidata. Hold unmatched works for review. During outages, pause new lookups to avoid silently creating duplicate works under a second provider.

- **TheTVDB** covers both categories. Its [v4 guidance](https://github.com/thetvdb/v4-api) recommends caching and documents merge updates. Explore a negotiated license if durable local search matters. [Linked attribution](https://www.thetvdb.com/api-information) accompanies metadata unless waived.
- **TVmaze** offers [fuzzy series search and IMDb lookup](https://www.tvmaze.com/api). Review CC BY-SA obligations for any combined database or negotiate enterprise terms before adoption.
- **IMDb** offers [licensed movie and TV metadata through AWS Data Exchange](https://data.imdb.com/documentation/api-documentation/getting-access/). Its [personal noncommercial datasets](https://data.imdb.com/non-commercial-datasets/) cannot support a commercial launch.

## Proposed pilot acceptance tests

- For each launch locale and tab, find at least 18 of 20 predefined titles in the first five results. Include remakes, aliases, older works and non-Latin scripts.
- Verify zero duplicate works after changing language, zero cross-category matches for identical numeric IDs and unchanged personal order after popular lists refresh.
- Simulate missing posters, a timeout and HTTP 429 on mobile. Existing comparisons remain usable, failed search offers retry, and no saved choice disappears.
