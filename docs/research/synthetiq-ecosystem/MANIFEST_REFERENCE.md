# Player module manifest and ZIP

Use one top-level folder with exactly one `.json` manifest and at least one local `.js` file. `module.json` and `index.js` are the documented layout. The manifest filename is flexible. Resolve the runtime entry inside the module with a relative path. Exclude absolute paths, `..`, symlinks, extra JSON, tests, media, generated data, logs and credentials. Use a fresh versioned ZIP for each release and record the exact bytes’ SHA-256. [Official manifest reference](https://synthetiq.uk/modules/#manifest-reference) · [Official text ZIP](https://synthetiq.uk/modules/downloads/local-text-demo-1.0.1.zip)

| Field | Status on the public authoring contract | Constraints |
| --- | --- | --- |
| `id`, `name` | Required on strict V2/V3/V4 | Nonempty strings. Stable module ID and display label respectively. |
| `contentType` | Required | `video`, `image`, `text` or `music`. Use `video` for Live TV. Music availability is build-specific. |
| `contractVersion` | Explicit authoring baseline | Integer `2`, `3` or `4`. V2 is strict, V3 adds identity fields and V4 retains that shape. V3 for ordinary new modules per guide, V4 for this repository’s on-demand video modules. |
| `moduleVersion` | Include on every authored version | Immutable release version string. The public guide does not specify enforced SemVer parsing. Bump when bytes change. |
| `moduleFamilyId`, `moduleIdentity`, `moduleIdentityNumber` | Required for V3+ | Nonempty family and identity strings, positive integer number. Preserve all three and `id` on updates. Obtain a fresh production identity from the registry maintainer, since guide examples reserve fixture identities. |
| `releaseTrack` | Required for V3+ | `stable`, `beta` or `nightly`. Track is release metadata and does not limit who can download. |
| `config.runtime.mode`, `config.runtime.entry` | Required | `"local"` and an existing entry such as `"index.js"`. Remote `scriptUrl` and downloaded executable code are outside the contract. |
| `config.caps` | Required for strict manifests | Provide all four integers below. |
| `config.baseUrl`, `config.apiBaseUrl` | Optional | Authorized source and API origins. Keep output media URL absolute and item identity stable. |
| `config.capabilities` | Optional explicit opt-ins | `discovery_v1`, `live_discovery_v1`, or the separate `live_sports_v1` display capability only when implemented and supported on the target. Exports and a version number alone do not enable them. |

| Required cap | Inclusive range |
| --- | --- |
| `homeMaxResults` | 1–120 |
| `maxResponseBytes` | 16,384–5,242,880 bytes |
| `timeoutMs` | 500–30,000 milliseconds |
| `maxConcurrentRequests` | 1–8 |

The guide describes effective discovery version as `contractVersion` when present, with legacy `formatVersion` as an import path. Prefer an explicit numeric `contractVersion`. Caps inform client policy and do not establish native transport timing or playback. Site links and referenced artifacts in this review did not expose a standalone Player JSON Schema or importer source for `6fa31c5c`. The downloadable text example is an instance. Aroki’s separately published docs manifest and format reference describe a different format. [Player guide, lines 12–67 and 87–91](https://synthetiq.uk/modules/guide.md) · [Aroki format reference](https://synthetiq.uk/modules/aroki/FORMAT_REFERENCE.md)

## Static inspector coverage

The public MIT-licensed CLI `synthetiq-module-tester` v`0.1.0` was inspected and run at `b4686e8c592a1e73eb0c940f4cc7730bf745dac3`, GitHub `main` HEAD at retrieval. Its dependency `adm-zip` was locally pinned to `0.6.0`. It checks up to 20 MiB ZIP size, 10 MiB declared uncompressed bytes and 50 non-directory entries, basic `/` and `..` path checks, one JSON, at least one JS file, a subset of manifest fields, entry presence, JS syntax via `vm.Script`, and required export-like source patterns. Nested `streams` arrays generate a warning. A CLI PASS has `evidenceLevel: "CONTRACT_ONLY"` and `playback: "PLAYBACK_UNVERIFIED"`. Syntax and export recognition do not execute the entry, inspect return values or establish that a client accepts it. [Pinned `lib/inspect.js`](https://github.com/kas021/synthetiq-module-tester/blob/b4686e8c592a1e73eb0c940f4cc7730bf745dac3/lib/inspect.js) · [Pinned CLI](https://github.com/kas021/synthetiq-module-tester/blob/b4686e8c592a1e73eb0c940f4cc7730bf745dac3/bin/synthetiq-module-tester.js)

| Comparison | Result from the pinned inspector using harmless ZIP fixtures |
| --- | --- |
| Official V3 text package and locally packaged inline V3 video fixture | PASS for both. The inspector’s own three tests also passed. |
| Strict V2 text manifest, removing only the V3 identity and release-track fields | FAIL `MANIFEST_CONTRACT`, since the tool applies a floor of 3 despite the guide documenting explicit V2. |
| V3 manifest without `moduleVersion`, the identity block, and all caps | PASS. The inspector’s repository also includes a passing test fixture without those fields. |
| Contract versions `99`, `3.5` and `"invalid"` | PASS for all three. The tool uses `Number(contractVersion || formatVersion || 0)` with a `< 3` check. `NaN` also bypasses the `>= 3` track check. Positive unsupported or fractional values are outside the documented authoring contract. |
| Numeric `id`, boolean `name`, invalid base syntax, cap outside range, unknown capability | PASS. Inspector string-coerces identity labels and omits the other shown field checks. It also recognizes old `moduleId`, `moduleName` and `displayName` aliases. |
| `formatVersion: 4` alone | PASS. This verifies inspector fallback reading only. Capability negotiation for legacy imports remains client-specific. |
| V4 Video fixture with both discovery flags and only the four base video exports | PASS. No capability/handler cross-check or handler invocation. |
| Music fixture with `extractTracks` and `extractAudioUrl` | FAIL with two `HANDLER_MISSING` errors. A corresponding `music` fixture with the video handler names passed. Music support must follow the guide and the actual target instead of the inspector’s lookup table. |
| Root-only ZIP and manifest/entry in separate top-level folders | PASS for both. The inspector finds a JS path by suffix and does not enforce a single folder or manifest-relative containment. The guide still requires the single-folder layout and excludes symlinks. |

Reproduce the ordinary static stage with `node bin/synthetiq-module-tester.js /absolute/path/to/module.zip --json` from the pinned tester checkout. For an authored ZIP, check paths, exact contents, strict field types and ranges, and capability gates independently. Confirm install in the intended app with an isolated profile, then verify relevant handlers and native behavior. Record unavailable tools or targets as `TESTER_UNAVAILABLE` or `UNVERIFIED` in guide terms. This repository reports inapplicable or unavailable execution using its recorded stage status. [Tester own tests](https://github.com/kas021/synthetiq-module-tester/blob/b4686e8c592a1e73eb0c940f4cc7730bf745dac3/test/inspect.test.js) · [Guide validation checklist](https://synthetiq.uk/modules/#validation-and-release-checklist)
