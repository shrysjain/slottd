# Imports and future formats

Start with user-initiated file imports once people trust the first list. Adding a catalog produces little value if people cannot bring their history, find the right edition or take their work elsewhere.

## Letterboxd first

[Letterboxd account export](https://support.letterboxd.com/hc/en-us/articles/15179196880911-Can-I-get-a-copy-of-my-account-data) is the first route to test. Confirm the archive layout using a consenting tester's sample before committing to a parser. Avoid a dependency on [beta API access](https://letterboxd.com/api-beta/).

1. Begin with the watched CSV. Offer local file selection, a preview and a clear cancel action. No password or account connection. Ignore reviews, friends and private notes. Limit accepted size and parse as data, including quoted commas and newlines.
2. Prefer stable film identifiers and verified mappings. A Letterboxd URL alone does not supply a TMDB ID. Title, original title and release year generate candidates. Present uncertain matches side by side with a “Leave unmatched” option. Match the medium as well as the ID.
3. Keep one work per library. If diary support follows, preserve genuine repeated watches as separate logs. Never invent dates from a watched list. Keep watchlist entries separate from experienced works.
4. Preview counts of new, existing, ambiguous and rejected rows. Commit only after review. Provide undo for that import without removing pre-existing data. Discard source bytes and retain enough local provenance to recognize a repeated import.
5. Offer “Choose three to rank” from the imported pool. Ignore old stars by default. They create no wins, ties, queue priority or initial positions. An optional picker for previously favorited items is a separate experiment.

Test identical reimports, changed files, multilingual titles, identical titles in different years, duplicate rows and partial failures. Rankings must be identical with the old scores stripped. Confirm that exporting and restoring preserves order, shared ranks, unranked items and all user-owned history.

## Other migration paths

- **IMDb.** Validate a user-exported CSV and resolve exact IMDb IDs through the [TMDB lookup](https://developer.themoviedb.org/reference/find-by-id) where allowed. [IMDb's noncommercial datasets](https://developer.imdb.com/non-commercial-datasets/) are a different product with separate restrictions.
- **Music.** A saved album in a [Spotify library](https://developer.spotify.com/documentation/web-api/reference/get-users-saved-albums) may be unheard. Defer account linking until access is confirmed and users ask for it. Match artist, album and edition to a release group with review for ambiguous versions. Do not infer a preference from streams.
- **Books and games.** Test [Goodreads exports](https://help.goodreads.com/s/article/How-do-I-import-or-export-my-books-1553870934590) and [Steam library visibility](https://developer.valvesoftware.com/wiki/Steam_Web_API) only after deciding to support those categories. Ownership does not establish completion.

## Source candidates

**Books.** Evaluate [Open Library dumps](https://openlibrary.org/developers/dumps) for an independent search index. Map ISBN to Edition and then Work. Keep translation preferences as optional edition detail. The [API guidance](https://openlibrary.org/developers/api) discourages using public endpoints as a third-party backend. [Licensing guidance](https://openlibrary.org/developers/licensing) acknowledges possible existing rights. Check cover images separately. [Google Books terms](https://developers.google.com/books/terms) restrict charging for an application without permission.

**Games.** Evaluate [IGDB](https://api-docs.igdb.com/) for base games, versions and remakes. It offers noncommercial access under Twitch terms, describes a commercial partnership route and documents four requests per second with eight open requests. Keep remakes distinct, and ask whether ports should share a rank. [RAWG](https://rawg.io/apidocs) has conflicting free-tier language between its plan and terms sections. Get written clarification before relying on it.

Expand one category at a time. Choose the next one using requests from returning users, sample-catalog coverage and a viable rights path. Repeat the original recognition, ranking and retention tests for each.
