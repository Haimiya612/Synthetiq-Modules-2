# ASCENDANCY — Category B03

Baseline 35fbbe94fc724b5ccce157c13f4fc1ae4971463a. The five B01/B02 priority candidates were rechecked via first-party public pages. No media or protected episode requests. Reorder priority to AnimeParadise, animeY, WatchAnimeX, AnimeStream, Anistream based on observed technical signals, not established native compatibility.

- **AnimeParadise**: Public Home HTTP 200: featured title, schedules, recent releases, genre navigation and artwork visible. API host root HTTP 404 with JSON route-not-found response. Independent developer reports describe HLS, multiple quality levels and external subtitles, but do not establish an operator-supported external-player contract. No protected episode request or media retrieval. Source: https://www.animeparadise.moe/
- **animeY**: HTTP 200: copyright policy dated October 11, 2026 explicitly covers media delivered through service infrastructure; catalogue appearance does not grant copy or redistribution permission. Help describes per-server SUB/DUB and quality availability. No external native interface documented in reviewed pages. Source: https://animey.to/dmca
- **WatchAnimeX**: HTTP 200: status page displayed all systems operational, including separate catalogue API and playback gateway, last checked Dec 13, 2026. No API schema, native test asset or external entitlement supplied. Source: https://status.watchanimez.me/
- **AnimeStream**: HTTP 200: about page describes discovery, metadata and source-dependent playback. August 11, 2026 terms distinguish managed and third-party media and prohibit unauthorized API misuse. No native external-player contract established. Source: https://anime.uniquestream.net/about
- **Anistream**: HTTP 200: changelog distinguishes built-in and third-party players, captions, casting, and availability filter. Indexed Home shows failed sections and third-party content notice. Casting is not native integration evidence. Source: https://anistream.one/changelog

## Verification

Node v22.16.0: existing playback bridge regression suite PASS (one Node subtest containing ten internal checks). Syntax PASS. Local source and test Git hashes matched main exactly: 0d524e2a795d3c327e2c77f828073c5dbc31d378 and 763b6c88bd66a1f588ccb43f1d9cd1db6132d1ff. Direct GitHub checkout failed DNS; full npm regression, official module tester and actual provider playback not run. No implementation changed.

## Actionable gate

For AnimeParadise first, obtain the operator-supported external-player contract, exact title/episode/audio identity, fresh authorized HTTPS media response, permitted authentication/expiry semantics, and a cleared test asset. Verify quality, actual audio and captions, startup and seek. V7 presently rejects tokenized URLs by design; do not strip signatures or export protected browser sessions. If the partner explicitly supports signed native URLs, use a separately scoped integration that preserves its intended access conditions. Use the same process for the other four. No need for another generic screening pass.

No new package, no Player modification, no CI. Bundle 22 unchanged. Category A remains paused.
