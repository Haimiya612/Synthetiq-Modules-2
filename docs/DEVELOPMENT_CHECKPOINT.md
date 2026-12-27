# December 27 cleanup checkpoint

Owner requested a clean active checkout: Re:ANIME module packages, provider-specific source/build/tests/receipts and all retired bundle ZIPs removed from the current tree. Historical work and signed Bundle 23 remain available at [7158f67](https://github.com/Haimiya612/Synthetiq-Modules-2/tree/7158f67c41dcff0b6cdc95d09fa2ea40ec9321bb). The canonical feed is disabled and empty; the public signing configuration remains pinned to the last release. Keep one exact diagnostic beta.6 ZIP for local QA, and use [CATALOGUE_DESIGN.md](CATALOGUE_DESIGN.md) and shared-home for future providers. Historical screenshots, receipts and intake below refer to their recorded revisions, not current live entries. No new provider or native acceptance is claimed.

---

# ASCENDANCY development checkpoint — 2026-12-20

## Baseline and boundaries

- Production baseline: `2d1cb60a14c84d192f16f18a4c1649f5650cf042`, Bundle 23, Re:ANIME Discovery beta.15 only. It has no native playback. Preserve the existing public key, immutable packages, historical diagnostics, and unchanged main import URL.
- Development target: Synthetiq Player 9.0.112+292 on iOS. The [official Player guide](https://www.synthetiq.uk/modules/) describes V9/V9.1 and a later reference source; a local Node check does not certify that installed build.
- This change set contains development code, tests, and evidence, not module ZIPs or a feed update. No live Player change, credentials, CI, or paid services.

## Workstreams and evidence

| Lane | Result |
| --- | --- |
| SDK | Read the official HTML and [complete Markdown](https://www.synthetiq.uk/modules/guide.md); assess Prompt Builder constraints before every adapter. The linked demonstration ZIP is MIT and text-only; it is not an anime or video fixture. |
| Provider queue | [Current matrix](../catalog/ascendancy-provider-matrix.json) joins the 72-row December 20 snapshot with 71 historical rows. Of 59 anime rows: A 0, B 33, C 5, D 8, E 0, U 13. Some grades carry historical evidence, not new live tests. The seven separately tagged Donghua listings and six nonprovider rows are not counted as anime candidates. |
| Adapter | Opt-in [offset paging helper](ascendancy-offset-feed.md) for a documented fixed window and trustworthy totals; no provider assumed and no provider made playable. |
| Playback | [Generated controls](ascendancy-owned-playback-control.md) separate real decoded frames and audio from FFmpeg exit status. fMP4 input seek returned no samples or frames in this environment despite a zero decoder exit. This is not a Player or provider result. |
| QA | Cover same-name/different-ID results, reject duplicates and malformed pages, verify retry and true exhaustion. |
| Release | [Read-only preflight](PACKAGING_AND_RELEASE.md) rejects identity, versioned byte or publisher-key drift. The checked-in public verifier passes Bundle 23. |

Reviewed the [public static tester](https://github.com/kas021/synthetiq-module-tester) at `b4686e8c592a1e73eb0c940f4cc7730bf745dac3`; its pinned dependency was installed in an isolated checkout with lifecycle scripts disabled. Its three own tests and static inspections of the official local text demo and the Re:ANIME ZIP passed. The tool does not execute modules or import them into Player. Native import after the publisher transition and physical playback of this batch: **NOT TESTED**. Live native eligibility: **BLOCKED** without a cleared provider contract and exact test asset.

## Read-only references

- [Official Player collection](https://github.com/kas021/Synthetiq-Modules) and [Module Testing PL](https://github.com/kas021/Module-Testing-PL): signed binaries and identity/import references, not source templates. [Testing Modules 1–4](https://github.com/kas021/Testing-Modules-1-2-3-4) is a Player QA distribution, not grounds to copy package internals.
- [Manga sources](https://github.com/Synthetiq-HQ/synthetiq-manga-sources), [Aroki](https://github.com/kas021/AROKI-Connectors), [Aroki testing](https://github.com/kas021/Testing-Modules-AR) and [AnyGo](https://github.com/kas021/AnyGo-Sources) are app-specific references; their loose sources/manifests are not evidence of Player V4 compatibility. No code/packages were copied from these repositories and no reuse permission was inferred from public visibility.

## Resume without repeating intake

1. Keep AnimeDoc outside the FMHY-only active queue; historical preflight remains available but its authenticated/paid playback is not authorized. Keep earlier Re:ANIME/FlixCloud and Category A/B records intact.
2. Advance only on direct evidence: permission to integrate, documented native HLS/MP4 interface, and a cleared asset with exact episode and language. Aniraku's own-client API is not that evidence; Shonen's documented browser embedding is not a raw media grant.
3. When one becomes eligible, use the SDK and adapter tests, verify startup, seek/EOF, audio and captions on the installed Player, then request approval for the signed main-feed update. Otherwise continue the 13 unresolved anime rows and keep known findings timestamped.

## Pass 2 — automatic lead handoff

The initial counts above are the first-batch snapshot. The follow-up documentation check found six catalogue-only leads, three scoped restrictions and four still unresolved. Current counts: **A0/B39/C5/D11/E0/U4** (59 anime rows). The intake agents sent qualified observations directly to the catalogue and playback lanes. No evidence packet was ready for native integration. Use the [handoff procedure](ascendancy-provider-handoff.md) to route evidence without converting a listing, browser embed or marketing claim into a native result.

## Pass 3 — coverage-aware scout order

[Pass 3](ascendancy-coverage-pass-3.md) reconciles all 59 anime rows against the pinned Modules 1 and Shionami snapshots and records 32 targeted documentation dispositions. Five exact Modules 1 names overlap; Shionami adds two separate profiles for providers already in those five. The queue prefers uncovered names, treats near-name matches as uncertain, and cannot route owner-paused or restricted rows to engineering. Current qualifying counts: **A0/B36/C5/D14/E0/U4**. Taizen is a conditional, attributed metadata path upstream of MeguAnimes, not a new playable anime module. No feed, signing, or CI change.

The [offline Taizen prototype](ascendancy-taizen-metadata-qa.md) tests exact IDs, partial errors, sparse episodes, and a visible linked footer. It does not call the API or enter Player; the required attribution surface is not documented for all Player views.

## Pass 4 — supported Player playback routes

Use the [route and device-evidence matrix](ascendancy-player-playback-routes.md) for all future playback work. It separates documented Player inputs, exact-build owned fixture receipts, local FFmpeg controls and app-level non-module input features. No external provider qualified. [Alias-scoped evidence](ascendancy-alias-provenance.md) does not extend an operator's policy to adjoining FMHY names. Two-page Taizen metadata QA and a packager preflight regression improve development controls without changing the production feed.

## Complete-list scope

The owner later supplied all 72 Anime Streaming rows explicitly, including the seven separately labeled Donghua rows. The [full-list receipt](ascendancy-full-fmhy-scope.md) now records those alongside the 59 anime and six nonprovider rows. The exact-link inventory distinguishes named destinations, inline mirrors and references without following indexes into new providers. No qualified native route emerged; existing holds and production remain unchanged.
