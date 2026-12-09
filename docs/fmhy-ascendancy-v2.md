# ASCENDANCY V2 — FMHY intake and bundle 2

- **Date** 2026-12-09
- **Inventory** [FMHY Video](https://fmhy.net/video)
- **Import** [Synthetiq Modules 2](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json)

The [qualification ledger](fmhy-ascendancy-v2-ledger.csv) records the first pass across Stream Aggregators, Dedicated-Server, Multi-Server, Anime Streaming, TV Streaming, Drama Streaming and Live TV. Multilingual candidates remain in their original sections. The section labels and ordinals refer to the captured inventory, whose order can change.

| Intake measure | Count |
| --- | ---: |
| FMHY bullet rows in the seven sections | 283 |
| Named provider or directory placements after splitting separately named alternatives | 320 |
| Repeated placements consolidated | 10 |
| Listed alternative-domain entries grouped with their provider records | 77 |
| Unique inventory records | 310 |
| Outside scope after intake | 22 |
| Candidate families screened for primary landing-page reachability | 288 |
| Candidates remaining without a landing-page check | 0 |
| Provider-specific capability or permission investigations | 25 |
| Candidates without a provider-specific capability investigation | 263 |
| Eligible for this release | 1 |
| BLOCKED by access, transport, compatibility or unresolved permissions observed during review | 239 |
| NOT TESTED beyond intake | 48 |

The initial screen used bounded, ordinary public GETs with redirects disabled. A landing-page response, page title, catalogue count or FMHY feature tag is source evidence only. The ledger leaves unsupported fields unknown and records separately observed denial pages even where a later landing response succeeded. Explicit challenge headers or denial pages are distinguished from generic HTTP failures. Redirect destinations and numbered mirrors were retained as evidence without creating extra modules. Properly named alternatives remain separate until their common operation is established. Provider-specific reviews are a subset of the overall intake.

The release includes one new module and two live channel entries. The intake did not establish release-ready native integrations for contemporary anime, mainstream films or series, or Asian dramas. Examples include animepahe's Cloudflare denial, Cinejoy's lack of a usable public catalogue or permitted playback route in the inspected material, and Einthusan's own-player terms. See the ledger for the outcome and evidence per candidate.

## TVAtlas · EbS 0.1.0-beta.1

- Real catalogue entries [EbS](https://tvatlas.app/channel/EbS.be) and [EbS+](https://tvatlas.app/channel/EbSPlus.be).
- TVAtlas supplies public channel metadata. The module checks the exact channel identity in JSON-LD and only resolves the corresponding official broadcaster master. The provider documents its browser-direct links and third-party data sources in its [methodology](https://tvatlas.app/methodology).
- Broadcast credit is © European Union, European Commission Audiovisual Service. The feeds provide EU-related information. The service documents the two programmes and public adaptive formats, and describes external viewing and educational/information use. The module streams from the broadcaster and bundles no video or audio. [Technical information](https://audiovisual.ec.europa.eu/en/about-ebs) · [Audiovisual FAQ](https://audiovisual.ec.europa.eu/en/faq)
- The module icon and channel artwork are original and contain no broadcaster marks.
- Search, details, one live playback entry per channel and optional discovery are implemented with Contract V3 local JavaScript. The four baseline handlers are available independently of support for the optional Live TV and home surfaces.
- Each channel has one verified adaptive master. 480p, 720p and 1080p are advertised. There is no separate server picker. The two channels have distinct programming. No subtitle rendition was advertised. Actual interpretation varies by programme.

## Acceptance evidence

| Check | Status | Evidence |
| --- | --- | --- |
| JavaScript syntax, manifest, identities, icons and package | PASS | Exact runtime manifest/ZIP and SHA-256 checks |
| Automated handlers and failure handling | PASS | Five module tests plus the existing 29 checks |
| Search, details and exact live channel references | PASS | Both real records resolved through the JavaScript handlers |
| Provider metadata and playback | PASS | Both public JSON-LD records, both master playlists and ten child playlist GETs |
| Media decode | PASS | ffmpeg decoded H.264 video at 480p and the English- and German-labelled AAC renditions on each channel. Sampled audio decoding does not establish that the programme carried distinct spoken interpretations. |
| Seasons, regular episodes, external subtitles and alternate servers | N/A | Continuous live channels with one master each and no advertised subtitle rendition |
| Local archive/index/bundle consistency and prior module regression | PASS | Immutable Open Animation package retained |
| Native Synthetiq import and playback | NOT TESTED | No iOS device or Player runtime was available in this environment |

Reproduce the local build with `npm run sync && npm run check`. Run the full Node checks and live HTTP verification with `SM2_VERIFY_LIVE=1 npm test`. Use `python3 scripts/verify-published-feed.py` for the public delivery check.
