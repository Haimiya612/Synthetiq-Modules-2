# OMNISCIENCE × ASCENDANCY progress

## Custody and scope

- Reconciled the current local `ascendancy/sol-max` worktree from `a08eef8459b2de059b2a5bdf426581b429f20231`. The preserved starting changes covered browser-first FMHY screening, the live discovery harness, and the partner adapter. The canonical remote `main` and its signed catalogue were verified at `7158f67c41dcff0b6cdc95d09fa2ea40ec9321bb`. Production serves Bundle 23 with Re:ANIME discovery `0.1.0-beta.15`.
- The saved 33-section owner directive at `/workspace/OMNISCIENCE_ASCENDANCY.md` matched its original hash `c260f1e850ac077b912517066bce582f31b3ba537580e84ebdd07a78732d450a` before execution. Six investigation tracks ran in two waves on the available three worker slots. Exact evidence is indexed in the [ecosystem knowledge base](research/synthetiq-ecosystem/README.md).
- Both Kinetiq repositories were inspected for compatibility. Their distinct local and remote revisions are recorded in the [compatibility matrix](research/synthetiq-ecosystem/COMPATIBILITY_MATRIX.md).

## Implemented and verified

| Work | Evidence |
| --- | --- |
| Re:ANIME discovery beta.17 | Per-feed snapshots reject duplicate/overlapping pages, changed totals and stale responses while allowing an exact corrected retry and real exhaustion. The beta.17 package SHA remained `047ac45e…31fbd4`. Fresh sandboxed Chromium requests on Dec 27 returned six 200 responses across Home, three searches, title details and watch metadata; 10 Home sections, 24 cards on page 2 and 25 episodes were observed. Player import is NOT TESTED; provider playback is BLOCKED. [Dec 27 receipt](../catalog/reanime-discovery-beta17-verification-2026-12-27.json) |
| Partner catalogue V4 | Added season-aware identities, explicit unavailable episodes, strict status/body metadata, rejection of obvious stream-path contradictions and `Retry-After` semantics including zero. Fixture/package regression tests cover these contracts. [Contract](partner-adapter.md) |
| Shared Home | Reproduced partial page overlap and reject it within the bounded fresh cache. Different feeds retain independent state; a corrected page can retry. [Source](../src/anime/shared-home.mjs) |
| FMHY browser intake | The Dec 27 rendered Anime Streaming section returned HTTP 200 with 152 links. Browser-screened 66 exact provider addresses across 59 tracked rows, plus the 3 current listing changes. Four pages showed an explicit interactive challenge. KAA’s new domain failed with a tunnel error; Lunar and AnimeHeaven loaded but exposed no documented native integration. Follow-up found no eligible contract for NekoWatch, Tsukuyomi or Aniclover. Cloud Browser control failed to initialize, so repository Playwright Chromium was used; no media requests were made. [Full receipt](../catalog/intake/fmhy-browser-2026-12-27.json) · [Qualification details](../catalog/intake/fmhy-qualification-documents-2026-12-27.json) |
| Media evidence | Package, certificate-verified HTTPS serving, and staged Nginx-origin smokes all passed with local generated fixtures and FFmpeg 8.0 built with TLS. Both Sub/Dub MP4 and fMP4 HLS decoded to EOF (192 frames, 385,024 audio samples) and after a 5-second seek (48 frames, 96,000 samples). This does not certify Synthetiq Player or any provider stream. [Receipt](../catalog/media-playback-preflight-2026-12-27.json) |

## Open gates

The original pre-retirement portable suite passed 298/298. After reconciling the newer main reset and subsequent adapter hardening, the current suite passed 181/181 and `npm run check` reported the intentionally disabled catalogue with 0 modules. The provider ledger contains no new verified authorized native interface. Re:ANIME discovery-only beta.17 awaits Player import and physical testing; playback remains BLOCKED. Historical native diagnostic results apply only to their pinned packages and app revisions. See the [test matrix](MODULE_TEST_MATRIX.md) and [next action](NEXT_ACTION.md).

## Remote continuity after the December 27 main update

The live remote `main` moved from the local common base `7158f67c41dcff0b6cdc95d09fa2ea40ec9321bb` to `434c79b9ebc9b1825e1879485324e500bea4c8f7` with the explicit message “Retire Re:ANIME experiments and preserve reusable catalogue design.” The development branch had one unique commit, so its history was merged with the newer main commit on `ascendancy/sol-max`; the local `main` ref and remote `main` were not written. The upstream retirement is honored in the merged tree. Removed experiment code, bundles and prior receipts remain reachable in Git history. The branch-only beta.17 refresh overlay and its dependent test/smoke scripts were removed from the current tree because their source dependency was retired; the separately built beta.17 ZIP is preserved in the private recovery package and remains a discovery-only, unimported candidate.

After resolving that integration, `npm test` passed 177/177 with no skips, `npm run check` reported the intentionally disabled catalogue with 0 modules, and `git diff --check` passed. This does not certify provider playback, Synthetiq Player import or physical-device behavior.

## Caption route validation

The shared authorized partner adapter now rejects query-tokenized subtitle URLs unless a dedicated resolver is used, and rejects known HTML, playlist, segment or video-file routes in the subtitle role. Direct allowlisted caption routes remain unchanged. Deterministic fixtures cover tokenized VTT, MP4 and HLS-as-caption rejection plus a valid VTT response. Focused `tests/partner-adapter.test.mjs tests/module-packaging.test.mjs` passed 22/22; the full post-merge `npm test` passed 178/178 with no skips. `npm run check` reports the intentionally disabled catalogue (0 modules); no provider or native Player playback claim is made.

## Reported catalogue-body boundaries

The adapter now rejects an explicitly reported zero-byte catalogue body while retaining compatibility when the bridge omits optional `bodyBytes`. Exactly 1 MiB is accepted; larger responses still fail closed before JSON is read. Added deterministic tests for both boundary cases and the existing missing/invalid-size cases. Focused Partner V4/packaging verification passed 23/23; full `npm test` passed 179/179, 0 skipped. `npm run check` again confirmed the empty disabled catalogue.

## Fresh anime listing refresh

The current rendered FMHY Anime Streaming section was fetched again at 2026-12-27 01:29 UTC via the local Playwright screening harness after the Cloud Browser control again failed to initialize. FMHY returned HTTP 200 and 152 rendered links. No new provider addresses or listing changes were found; the three already tracked address changes were marked previously screened with their existing dispositions. The harness therefore did not reopen unchanged provider websites. Added a deterministic ledger test for this refresh; it passed 6/6 with the FMHY screening tests, and the full suite passed 180/180. [Listing refresh receipt](../catalog/intake/fmhy-browser-refresh-2026-12-27T012906Z.json).

## Client JSON consumption boundary

The shared V4 adapter now has a regression that proves invalid HTTP status, dropped/zero/oversized bodies, and unexpected final URLs fail before JSON consumption. A valid response is decoded exactly once. Focused Partner V4 and packaging tests pass 24/24; the full portable suite passes 181/181 with no skips. This is bridge-contract testing only and does not establish Player import or native provider playback.

## Verified local and remote checkpoint

The Primary GitHub connection resolved to `Haimiya612` and reported admin/push permission for `Haimiya612/Synthetiq-Modules-2`. After checking that the development ref still pointed to `32e4e372da2e2a08d69e135a117a4823b138fa7e`, the response-consumption and FMHY refresh checkpoint `a183615ae6fe6286daf245d19d873f349160950c` was pushed as a normal fast-forward to `ascendancy/sol-max`. Read-back confirmed the exact SHA; remote `main` remained `434c79b9ebc9b1825e1879485324e500bea4c8f7`. GitHub reported no push or pull-request Actions runs for the new commit. The candidate and main trees contain no GitHub workflow, Codemagic or Bitrise trigger configuration.

## Playback bridge evidence alignment

Corrected the bridge overview to cite the present focused playback suite (11/11) and repository suite (181/181). The B04 loopback TLS/FFmpeg result remains clearly labeled synthetic; provider playback and Player/device acceptance remain unverified.

## Native media suffix validation

Independent review found that HLS and MP4 declarations rejected only a subset of incompatible filename suffixes, allowing Matroska, WebM and MOV paths through static catalogue validation. Commit `4583ff05f245255284c880cd3332b8e0d53f603a` rejects those known incompatible video types for both declarations and rejects `.m4v` when declared as HLS, while preserving extensionless routes and valid HLS/MP4 suffixes. Deterministic HLS and MP4 mismatch cases pass, and the package VM test confirms the builder embeds the checked adapter. Focused partner/package and playback suites passed 35/35; the complete suite passed 181/181; catalogue check passed with the intentional empty catalogue. The change is on `origin/ascendancy/sol-max` at the exact same SHA; remote `main` remains `434c79b9ebc9b1825e1879485324e500bea4c8f7`; GitHub returned zero push/PR runs. Player import and provider playback remain untested.

## Packaged manifest bridge validation

Hardened the reusable packaged fixture route to require a numeric HTTP status and validate reported manifest size before JSON read, while retaining the bridge’s documented omitted-optional-metadata behavior and distinct 401/403 denial. Added regression checks for malformed statuses and body sizes, a stale-but-unknown final URL, the exact 65,536-byte limit and one-read behavior. The focused packaged-route/partner/package suite passed 25/25 and full `npm test` passed 181/181; `npm run check` passed with the intentionally disabled catalogue.

## Repeat anime listing refresh

The repository Playwright screen fetched FMHY’s current Anime Streaming section again at `2026-12-27T02:02:55.466Z`: HTTP 200, 152 rendered links, no new addresses or changed listings. The three known changed-address entries were carried forward with their prior dispositions and were not reopened. The focused listing/scope suite passed 6/6 and `npm run check` passed with the empty disabled catalogue. Receipt: `catalog/intake/fmhy-browser-refresh-2026-12-27T020255Z.json`.

## Optional client-bridge flag validation

Partner catalogue and packaged manifest readers now reject supplied `bodyDropped` and `finalUrlKnown` metadata unless each value is boolean. This prevents truthy strings or null values from being silently treated as valid transport state. Omitted metadata stays compatible; a stale `finalUrl` is ignored only when the bridge does not claim that URL is known. A known exact final URL remains accepted. Added regressions prove malformed metadata fails before JSON consumption. Focused partner/package/packaged-route tests passed 26/26; the complete portable suite passed 182/182; `npm run check` and `git diff --check` passed. This is bridge-contract hardening, not a provider, Synthetiq Player or native playback certification. Commit `e3ac2a30891c6bec4b3a74b8535b430f2730873d` was normally pushed and read back on `ascendancy/sol-max`; remote `main` remains `434c79b9ebc9b1825e1879485324e500bea4c8f7`, and GitHub reported zero push workflow runs.

## Retry-After default and retry-count coverage

Added deterministic cases for absent, empty, malformed and oversized `Retry-After` values. Each case uses the documented 60-second default, makes no request before the deadline, and resumes only on an explicit refresh after the deadline. Partner/package tests passed 26/26; packaged-route/partner/package tests passed 27/27; the full portable suite passed 183/183; `npm run check` passed with the intentionally disabled empty catalogue. Source/test checkpoint `165a1e1239347762ee6076e64f74656e8028ed82` was pushed as a normal fast-forward; remote `main` stayed unchanged and the push workflow run list was empty.

## Direct HTTP FMHY refresh — rendered browser unavailable

A fresh direct HTTPS request to `https://fmhy.net/video#anime-streaming` returned HTTP 200 on 2026-12-27 at 02:32:37 UTC. Static HTML contained 152 anchors and 149 distinct addresses between Anime Streaming and Cartoon Streaming; comparison found no new named provider URL. This is listing-level HTTP evidence only: shared Cloud Browser initialization failed and the local Playwright browser exited before navigation. Provider-homepage challenges, rendered browser behavior and media playback were **NOT TESTED**. No provider status or access disposition changed. [Receipt](../catalog/intake/fmhy-direct-http-refresh-2026-12-27T023237Z.json).

## Coalesced rate-limit regression — 2026-12-27

Added deterministic coverage for three simultaneous adapter entry points encountering one in-flight HTTP 429 response. The callers share one transport request, all receive the rate-limit error, the response body remains unread, and no new request starts before the common `Retry-After` deadline. After the deadline, one explicit caller triggers one successful refresh. This supplements the existing single-caller delay, fallback, and retry-header cases; it does not change provider behavior or imply live-provider acceptance.

Verification on the continuation checkout: partner/packaged-route/package-focused suite **PASS 29/29**; full portable suite **PASS 185/185**, 0 skipped; `npm run check` **PASS** with the intentional disabled empty catalogue; `git diff --check` **PASS**. No FMHY provider homepage or media was tested in this batch. The shared Cloud Browser failed before page navigation, and the direct HTTP listing receipt remains listing-only evidence.

A fresh local `--changes` screening attempt also stopped at Playwright launch (`Target page, context or browser has been closed`) before any listing or provider navigation. No provider receipt was generated and no status was changed.

## Sync and recovery continuation

A documentation-only handoff receipt was committed and fast-forwarded from `9a2d5cc32fcd6c9afd265daff4bd0594b14f28cb` to `bb48f32c694a492e10e76b2375e555f84ed736d1` on `ascendancy/sol-max`. `main` remained at `434c79b9ebc9b1825e1879485324e500bea4c8f7`, and the exact push-event workflow query returned zero runs. No workflow configuration paths changed. Repository-wide Actions settings and webhooks were not separately verified. The primary checkout could not write a commit because persistent storage was full; the complete bundle and staged state are preserved in the latest recovery archive. No code or provider status changed and no new tests were run.

## Current portable verification refresh

On source checkpoint `342f8f59c8734c16533f997cb5504b8c8ff4975a`, `npm test` passed **185/185** with zero skipped and `npm run check` passed (`Disabled catalog OK: 0 modules`). The dedicated playback-bridge tests passed **11/11** on the documentation-correction worktree. The HLS adapter path guard already rejects `.mkv` and `.webm`, with regressions for both formats; the focused partner/package suite passed **28/28**. No new provider was qualified, no native Player/device playback was tested, and provider status remains unchanged.

## FMHY Anime Streaming listing refresh — 2026-12-27T04:03:20Z

A single direct HTTPS GET returned HTTP 200 (319196 bytes, response Date `Sun, 27 Dec 2026 04:03:20 GMT`). Static HTML parsed with `lxml` contained 152 anchors and 149 distinct addresses between the Anime Streaming and Cartoon Streaming section anchors. Compared with the archived direct-link inventory and the three recorded changed-address rows, no untracked named provider destination appeared. The three prior changes remain unchanged. This is directory-listing evidence only: rendered-browser/provider-homepage checks and media requests were **NOT TESTED**. No provider status changed. [Receipt](catalog/intake/fmhy-direct-http-refresh-20261227T040320Z.json).

Verification for the 2026-12-27 04:03 UTC listing receipt: the focused FMHY scope/receipt tests pass **5/5**, including a regression that ensures directory-only evidence cannot be treated as provider or playback qualification. The full portable suite passes **186/186**, zero skipped, and `npm run check` passes (`Disabled catalog OK: 0 modules`). The first full-suite attempt used the default `/tmp` on the full persistent overlay and failed five cases while creating temp directories; rerunning with `TMPDIR=/dev/shm` passed. No provider module was changed or reclassified.

## Remote checkpoint — 2026-12-27T04:08:51Z

The documentation/test checkpoint `f69e89a683337d828ed82637abd56c2a6a0f6eec` was pushed as a normal fast-forward from `8384975933c3c2ee8d035b26b8f422c515bca447` to `ascendancy/sol-max`. `main` remained `434c79b9ebc9b1825e1879485324e500bea4c8f7`; the exact-SHA GitHub Actions run query returned zero. Workflow inventory was empty. Actions permissions and hooks APIs returned 403, so those settings were not verified. No build was started.

## Official guide recheck — 2026-12-27 04:20 UTC

Direct retrieval of `https://www.synthetiq.uk/modules/guide.md` returned HTTP 200, 32,840 bytes, SHA-256 `51c8687145831c7d3b21de2e903053943f43f2054d0b5cdbd262625a4b4627fd`, identical to the existing pinned text. It confirms V3 for ordinary modules and V4 for deliberate discovery, separate from app version, and explicitly requires rights-cleared integrations. The official 1.0.1 text demo package (SHA-256 `34f4393c9b83b920a5bd3a4d811f06a04779092077ba60c8d6399a3e81b9cd2a`) is text-only; it is not a streaming implementation. No provider status or source code changed.

## Synthetic playback smoke refresh — 2026-12-27T04:27:09Z

The repository's owned generated-fixture smoke ran on source revision `854007776c4882106d25addbec18cf15b36c5008` with the system FFmpeg 7.1.5 fixture generator and retained FFmpeg/FFprobe 8.0 decoder. Loopback HLS-TS, fMP4 HLS, and MP4 passed EOF decode and a seek to five seconds; WebVTT passed. Fixture digest `f5e88129631ccc2dbfd6d28105471d84fffe7414e1f745486e1bf850fdaed930` and exact executable hashes are in [`media-playback-smoke-2026-12-27T042709Z.json`](../catalog/media-playback-smoke-2026-12-27T042709Z.json). This does not certify AVPlayer, Synthetiq Player import, provider media, or physical-device behavior.

## Official module guide and example recheck — 2026-12-27

The full official Markdown guide returned HTTP 200 and retained the exact prior SHA-256. Its current source note is V9.1 commit `6fa31c5c`; contract V3 is the baseline for ordinary adapters and V4 is optional discovery. The guide requires rights-cleared content and distinguishes package/static checks from Player import and native playback. The official text demo ZIP also returned HTTP 200, but is a text-only MIT example. Exact URLs, sizes, digests and limits: [`synthetiq-module-guide-check-2026-12-27.json`](../catalog/synthetiq-module-guide-check-2026-12-27.json).


## HTTP-date Retry-After compatibility — 2026-12-27 04:41 UTC

The partner adapter previously accepted numeric delay-seconds and only the IMF-fixdate spelling. Valid RFC 850 and asctime dates fell through to the 60-second default, which could resume requests before the provider's stated deadline. The adapter now parses all three RFC 9110 HTTP-date forms, validates the calendar date and weekday, and applies the RFC 850 two-digit-year 50-year rule. Invalid dates retain the bounded default; retries remain caller-initiated. Added deterministic fake-clock coverage for all date forms, a space-padded single-digit asctime day, invalid weekday fallback, and unchanged numeric/zero behavior.

Verification: partner adapter tests **PASS 28/28**; full portable suite **PASS 189/189**, zero skipped; `npm run check` **PASS** (intentional empty disabled catalogue); `node --check src/video/partner-adapter.mjs` **PASS**; `git diff --check` **PASS**. No provider status, module package, production catalogue, signing, or remote ref changed. This does not establish Player import, provider playback, or native acceptance.


## Playback bridge format/path agreement — 2026-12-27 04:54 UTC

A focused review reproduced a second fail-open contract gap: the V4 bridge accepted an MP4 pathname declared as HLS and a playlist pathname declared as MP4. It now rejects known HLS/MP4 container mismatches and obvious segment, manifest, unsupported-video, and HTML suffixes before calling the media verifier. Extensionless provider routes remain accepted and must still pass the existing verifier. Regression cases check both directions, case-insensitive suffixes, several unsupported paths, verifier non-invocation, and extensionless HLS/MP4. No player or provider playback claim is made.

Verification: playback bridge, signed playback bridge, packaged route, and partner adapter tests PASS 40/40; full portable suite PASS 189/189, zero skipped; catalog check PASS (intentional empty disabled catalogue); syntax checks for both changed adapters and git diff --check PASS. The earlier HTTP-date Retry-After fix remains included. Provider status and release catalogue are unchanged.
