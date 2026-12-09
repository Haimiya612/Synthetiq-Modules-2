# ASCENDANCY FORGE — parallel batch 3

Baseline: `089c86525dbe2c29ec812d0f8f108775948509e5`. Staging commit: `125a87fe62e58933c3012c10fd93674005adf2e4`. Production branch not modified.

## Implementations

| Provider | Fixture groups | Live search results | Discovery cards | Detail title | Artwork reference | Genres |
| --- | ---: | ---: | ---: | --- | --- | ---: |
| AnimeXin | 6 | 10 | 8 | [Martial Universe] Wu Dong Qian Kun Season 7 | Present | 4 |
| AnimeKhor | 6 | 3 | 8 | Renegade Immortal | Present | 6 |
| KissAsian | 6 | 3 | 8 | Blossom in Darkness (2026) | Present | 0 |
| KissBae | 6 | 1 | 8 | Dead-End Job | Present | 0 |

These are metadata-only ALPHA modules. Each uses public HTML title listings and search forms; episode and playback handlers explicitly reject requests. No playback URLs, access-control bypasses, credentials or copyrighted media files are included. Icons are original two-letter monograms, not official marks. The title references and artwork are remote; the package does not embed provider catalogues. AnimeXin root-level title references must have been discovered in the current runtime before detail lookup, so restored favorites may need a new search.

## Candidate intake

Twelve public landing pages were inspected: KissAsian, KissBae, Dramahood, KissNeo, MyAsianTV, DramaFren, AnimeXin, DonghuaStream, AnimeKhor, AnimeOnsen, AnimeParadise and AniZone. Eight were not added in this batch: further interface/terms evidence or distinct catalogue work is pending. Dramahood uses a related theme but independent coverage needs comparison. DonghuaStream's sampled detail response had no H1. DramaFren points to another domain and third-party drama catalogs. MyAsianTV landing results include episode-only URLs. Do not treat pending intake as completed implementation.

## Package and testing evidence

The existing three package hashes were checked against bundle 2's index and their bytes reused in bundle 3. New packages and bundle 3 use standard ZIP_STORED with the same Python ZipInfo header convention; prior packages remain DEFLATED and immutable. Builder gains explicit experimental-only compression settings. JavaScript package builder matched a Python-generated ZIP reference vector. SHA-256 reference vector and stored ZIP entries, CRCs, data lengths and byte hashes passed. Fixture groups were executed in an isolated JS function scope, and public search, catalogue and detail HTML were fetched freshly and executed through the exact adapters. Native Player support for stored ZIP packages and the 1 MiB response cap is NOT TESTED. Full Python rebuild and Node regression suite are NOT TESTED in this environment. No claim of native import or playback.

Evidence: FMHY video index and public provider listing, search and detail pages; no playback endpoints accessed.

Bundle SHA-256: c17a91b60f977703145ce2c3d1c47653207b11ddd9d11edcc150d4c4dbf9111b
