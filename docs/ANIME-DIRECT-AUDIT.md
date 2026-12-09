# Direct Anime Streaming inspection — 2026-12-09

Scope: the current FMHY Anime Streaming subsection only. Direct HTTP page inspection; no search engine queries. The inventory is based on a fresh directory read, not the older cached version. The 70 primary group pages and 17 directly named alternates returned HTTP 200. This is a landing-page audit, not a playback certification. Search CSE and auxiliary unlisted domains were not followed.

## Results

| Primary page kind | Count |
| --- | ---: |
| directory | 5 |
| catalogue | 43 |
| landing | 5 |
| discovery | 1 |
| minimal | 2 |
| multi-provider-claimed | 4 |
| third-party-aggregator-claimed | 2 |
| sample-data | 1 |
| donghua-catalogue | 6 |
| membership | 1 |

Anidap, AnimeX, WatchAnimeX and Yomi advertise multiple providers or servers. AniSnatch and YumeZone explicitly describe third-party aggregation. These are operator claims, not verified media-server identities. No direct media protocol or redistribution authorization was established by this pass. Ani.pm and AnimeOnsen returned minimal pages. KOIanime said its catalogue was showing sample data. Crimson Subs displayed a membership landing. animepahe retains the directory's content-safety flag.

Full per-group observations and alternate domains are in `catalog/anime-streaming.json`, reflected in `experimental.json`. All 70 groups remain disabled as media adapters. Existing five installable packages, the 78 original candidates, and paused live TV and general movie/series tracks are unchanged. No new module ZIP is advertised as working.
