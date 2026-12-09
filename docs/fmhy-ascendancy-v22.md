# ASCENDANCY V2.2 FORGE

This checkpoint starts from release `63f5d21`. The [experimental import feed](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/experimental/experimental/repository.json) uses repository identity `synthetiq-modules-2-experimental` and separate immutable package and bundle paths. Its first bundle contains two alpha modules. The committed production index and existing packages match release `63f5d21` byte for byte.

## Experimental modules

| Module | Maturity | Verified | Missing |
| --- | --- | --- | --- |
| animeTVplus `0.1.0-alpha.1` | ALPHA | Public popular and general catalogue metadata, excerpt search, basic title details and discovery | Full search, title synopsis, artwork, episodes, playback, audio and subtitles |
| Movy `0.1.0-alpha.1` | ALPHA | Film, TV and anime listing cards, excerpt search, available same-origin poster URLs and public JSON-LD details. Korean drama *Signal* returned title, synopsis and season count. | Complete search, episode records, native playback, audio languages and subtitles |

### animeTVplus

The catalogue and popular pages expose public structured title lists. The sampled title page returned an HTML verification challenge even though its status was HTTP 200. Catalogue and card details use only the public lists. Automated access rules exclude site search and API paths, so the module filters the lists locally. The episode handler reports the limitation. Artwork references from external image hosts are omitted. An approved title or episode interface would unblock deeper details in REPAIR. [Public catalogue](https://animetvplus.xyz/catalog) · [Automation rules](https://animetvplus.xyz/robots.txt)

### Movy

The three public browse pages expose HTML cards. Recognized detail pages expose public structured metadata. Search filters the current listing excerpts. The provider publishes a browser iframe as its developer playback interface. Player Contract V3 resolves direct native media. The automation rules exclude episode pages and playback query URLs. The module returns explicit errors for episode and playback requests. An approved native media interface and callable episode catalogue would unblock those functions in REPAIR. [Browse](https://www.movy.sx/browse/tv) · [Automation rules](https://www.movy.sx/robots.txt) · [Documented embed](https://www.vidy.st/) · [Player contract](https://www.synthetiq.uk/modules/)

## Inventory and reconciliation

| Measurement | Count |
| --- | ---: |
| Entire FMHY Video page listing rows counted | 972 |
| Original FMHY V2 listing rows | 283 |
| Baseline in-scope providers | 288 |
| Baseline completed individual reviews | 25 |
| Baseline preliminary screening blocks | 215 |
| Baseline completed individual reviews marked BLOCKED | 24 |
| Baseline awaiting individual investigation | 263 |
| New candidate follow-ups in this checkpoint | 39 |
| Baseline pending candidates with no new follow-up yet | 224 |
| New alpha modules | 2 |

The earlier totals overlap. The original 239 blocked entries include 215 preliminary screening blocks and 24 completed individual reviews. The original 263 pending include those same 215 preliminary blocks and 48 other pending entries. A follow-up may produce an exact interface restriction, a verified partial adapter, or an unresolved finding. For example, an HTTP 503 remains a transport observation. A rights claim or named API is insufficient evidence about the interface’s actual response format or integration rules.

The broader count includes provider listings, aliases, category cross-links, tools, downloads and other non-module entries. These are row counts rather than unique streaming providers. The [full-page section counts](fmhy-video-inventory-coverage.csv) and [new provider follow-ups](fmhy-ascendancy-v22-reviews.csv) build on the [original ledger](fmhy-ascendancy-v2-ledger.csv). The next entertainment batches remain pending.

## Verification and promotion

- **PASS** JavaScript syntax, module contracts, experimental bundle build and production byte-for-byte regression.
- **PASS** Live catalogue checks for both adapters, animeTVplus excerpt lookup, Movy excerpt lookup and valid Movy title metadata.
- **NOT TESTED** Native installation and native playback on iOS. Playback is unsupported by these alpha implementations.
- `npm run sync:experimental` generates the feed. `npm run check:experimental` checks generated files. `SM2_VERIFY_FORGE=1 npm test` enables live catalogue checks.
- `python3 scripts/verify-published-feed.py --experimental` checks the public ZIPs, identities, icons and package hashes. Maturity is tracked in the experimental catalogue and release documentation. BLOCKED candidates have investigation records.
- FORGE saves implementations with verified partial functionality. REPAIR addresses implementation and integration gaps. REFINE adds and verifies available title and playback features. RELEASE promotes verified modules through the production pipeline.
