# Music search and artwork for Slottd

**Start with albums.** Give listeners one ranked position per album, let them log repeat listens and keep every comparison usable without cover art or a streaming subscription. Use MusicBrainz core metadata for identity. Treat artwork as a separate purchasing decision. This recommendation assumes a small private pilot and a possible commercial product later. Sources checked December 30, 2026.

## What counts as one album?

Use the [MusicBrainz release group](https://musicbrainz.org/doc/Release_Group) ID as the album key. A listener who logs the original CD and then a deluxe download should see two listens and one rank. Store the specific release ID on a listen when known. Preserve re-recorded albums as separate choices under the [grouping guidelines](https://musicbrainz.org/doc/Style/Release_Group). Show artist, title, first release year and any distinguishing label so that identically titled albums remain recognizable.

If listeners ask for songs, give them a separate ranking based on [recording IDs](https://musicbrainz.org/doc/Recording). The same recording can appear on a single, an album and a compilation. A live performance or remix gets a separate entry. For imports, resolve known IDs first. Use [ISRC](https://musicbrainz.org/doc/ISRC), artist credit, duration and version labels to suggest matches. Ask the listener to confirm ambiguous matches. Preserve earlier comparisons when linking a manual entry to a catalog ID.

## Search that works on a phone

Start with one submitted [release group search](https://musicbrainz.org/doc/MusicBrainz_API/Search). Search both title and artist, favor official albums, label compilations and live albums, and offer a wider search for missing results. Put exact title and artist matches first. Keep the original spelling on screen while tolerating case, punctuation and omitted accents in matching. Offer manual entry if the service fails or the title is missing.

The [public API](https://musicbrainz.org/doc/MusicBrainz_API) requires an identifying User-Agent and limits an application to one call per second. Coordinate that limit across servers, combine duplicate requests and cache permitted fields. Even ten simultaneous distinct searches can leave the last user waiting nine seconds before their query starts. For autocomplete or a larger audience, build a local search index from the [twice-weekly snapshots](https://musicbrainz.org/doc/MusicBrainz_Database).

Use popularity only to break close search ties. [ListenBrainz](https://listenbrainz.readthedocs.io/en/latest/users/api/popularity.html) reports unique listeners and plays by release group. Prefer unique listeners to reduce repeat-play bias. These counts reflect one community. Keep them out of personal scores. For bulk use, evaluate the [CC0 ListenBrainz dumps](https://metabrainz.org/datasets/postgres-dumps) and compute aggregates offline.

Before rollout, test 100 mobile queries covering recent releases, misspellings, non-Latin titles, niche artists and duplicate editions. Proposed targets are the intended album in the first five results at least 90% of the time and results within two seconds for 95% of searches at expected traffic. Measure both during a pilot. Record catalog gaps separately from ranking misses so the team can distinguish missing data from poor search ordering.

## Rights and alternatives

**MusicBrainz.** [Core data](https://musicbrainz.org/doc/MusicBrainz_Database) is CC0, including artist credits, titles and IDs. Exclude community ratings, genre associations and annotations. Those and [live replication packets](https://musicbrainz.org/doc/About/Data_License) carry noncommercial share-alike terms unless separately licensed. Hosted service access has separate conditions. [MetaBrainz](https://metabrainz.org/supporters/account-type) directs even pre-revenue startups expecting revenue to commercial accounts. It lists stealth access from $0 and Bronze for public startups from $100 per month. Confirm service capacity separately.

**Cover art.** The [Cover Art Archive API](https://musicbrainz.org/doc/Cover_Art_Archive/API) can return a representative front image by release group, but [copyright remains with the owners](https://coverartarchive.org/). Default to consistent title-and-artist tiles for missing or uncleared images. For licensed covers, request a [Music Story](https://music-story.com/en/for-music-services) quote. Verify comparison screens, territories, offline caching, public share cards and post-contract removal in writing. Its default editorial use excludes redistribution.

**Apple.** The [iTunes Search API](https://performance-partners.apple.com/search-api) supports albums and songs at roughly 20 calls per minute. Art is promotional and requires a nearby linked store badge. [Apple’s developer agreement](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) ties MusicKit art and text to playback or playlist management and separately restricts Music Feed art to promotions. Avoid using either for independent ranking cards.

**Spotify.** [Personal access](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers) requires a Premium owner and is limited to a small allowlist. [Business access](https://developer.spotify.com/personal/documentation/web-api/references/changes/december-2026) requires verification and approval. [Policy](https://developer.spotify.com/policy) requires attribution and links, prohibits games and analysis of Spotify content, and limits commercial use. [Caching is temporary](https://developer.spotify.com/terms). Seek explicit approval before using Spotify in comparisons. Avoid relying on [removed popularity fields](https://developer.spotify.com/personal/documentation/web-api/references/changes/february-2026).

**Discogs.** Consider it for exceptional physical editions. Its [API terms](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) require linked attribution and prohibit commercial use of restricted data. Keep manual matching available independently of every provider.

## If a provider goes offline

Keep the saved CC0 title, credit and year alongside each album key. If a cover expires or fails to load, swap in the text tile without moving either comparison button. If a catalog refresh fails, retain the last successful index and let users rank manual entries immediately. Reconcile them later without changing the order of past decisions.
