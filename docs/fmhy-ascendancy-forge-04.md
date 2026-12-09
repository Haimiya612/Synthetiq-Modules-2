# ASCENDANCY FORGE — parallel batch 4

Baseline: `bc18a62a752d7f04d98d29ffe1a6f94512e0346a`. Staging commit: `c4c3d4dc55ba910f21c6e180ccafde567f580d60`. Main observed at `63f5d21a0cc65be88313a51d6addae43ffdf1dde`; no production mutation requested.

| Provider | Fixture groups | Live search | Discovery | Sample detail | Artwork reference | Genres |
| --- | ---: | ---: | ---: | --- | --- | ---: |
| Dramahood | 6 | 1 | 8 | The Story Untold | Present | 1 |
| DonghuaStream | 6 | 1 | 8 | Spirit Sword Sovereign | Present | 7 |

Both additions are metadata-only ALPHA modules. Public title catalogue, search and title detail passed using freshly retrieved HTML. Episode and stream handlers explicitly reject requests; no native playback route was qualified. Each has an original monogram icon, not the provider's official logo. Only remote artwork references are included.

Dramahood uses the observed /genres/drama/ catalogue because /drama-list redirects there. DonghuaStream uses title-only cards and prefers a valid direct poster src before data-src. Prior sampled DonghuaStream detail lacked an H1; the new sampled detail passed. Other title variants remain untested.

Additional candidates inspected: Lucifer Donghua (extensive robots exclusions; deferred), AnimeOnsen (sample public search yielded no usable result), AniZone (observed reactive search form; no verified conventional query interface), OnDemandChina (redirected localized catalogue; direct-play crawler restriction respected). These are not new modules.

Packaging: existing bundle 3 SHA-256 verified; all seven old package hashes matched index. New packages and bundle 4 use the experimental ZIP_STORED convention. All nine nested package hashes, CRCs, archive entry counts and byte preservation passed. Native import, native playback, complete Python rebuild and full Node suite NOT TESTED. Fixture groups executed independently against exact adapter sources. See [structured evidence](forge-04-evidence.json).

Bundle SHA-256: 783eb28625cad0e138f43b3cfbd6c8e2242792b88c2e736124b8d4eb718a3fd6
