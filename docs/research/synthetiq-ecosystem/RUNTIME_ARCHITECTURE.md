# Synthetiq Player module runtime

The public Player guide targets V9/V9.1 and cites source revision `6fa31c5c`. The historical device evidence in this repository is for iOS Player `9.0.112+292` on iOS 27.0 (`24A5380h` in the diagnostic receipt). The guide and device receipts describe different evidence. The public guide links examples and a package inspector. It provides no link to the cited native Player source. [Official Player guide](https://synthetiq.uk/modules/guide.md) · [Device receipt](../../../catalog/bridge-follow-redirects-verification.json)

## Loading and handler calls

1. Import a versioned ZIP with a single enclosing folder, a single JSON manifest, and a local JS entry. The strict manifest declares `config.runtime: {mode: "local", entry: "index.js"}` and four integer `config.caps` values. Explicit contract V2 uses the strict shape, V3 adds identity and release track, and V4 is the project baseline for discovery modules. Legacy `formatVersion` exists for historical imports. Module version, contract version, and app build are independent. [Manifest reference](https://synthetiq.uk/modules/#manifest-reference)
2. Define handlers on `globalThis`. Synchronous data or a Promise resolving to JSON-compatible data is supported. Use ordinary local JS with the documented bridge. Node imports, filesystem APIs, browser DOM, and runtime downloads of executable JS are outside the contract. The exact Player JS engine, context reuse policy, global bridge list, and native scheduler implementation are unverified from public source. [Handler contract](https://synthetiq.uk/modules/#index-js-and-handler-contract)
3. Keep the chain independent of call order. Video implements `searchResults(query)`, `extractDetails(itemRef)`, `extractEpisodes(itemRef)`, and `extractStreamUrl(episodeHref, language, bypassCache?)`. Details may receive a reference normalized against the source base, so use stable absolute identities that resolve in a fresh context. Select the requested episode and language exactly. An explicit fresh resolution may bypass a short-lived cached result. Empty search returns `[]`. Denials, failed transports and identity mismatches surface a safe error. A discovery capability is an additional entry point. [Handler contract](https://synthetiq.uk/modules/#index-js-and-handler-contract) · [Discovery reference](DISCOVERY_CAPABILITIES.md)
4. Place small metadata calls behind a source adapter. The app supplies `fetchv2` and consumes returned module payloads. Treat the JS-visible transport result, package decoder, and subsequent native request path as separate contracts. [Official bridge reference](https://synthetiq.uk/modules/#fetchv2-reference) · [Fetchv2 reference](FETCHV2_REFERENCE.md)

## Bounds and lifecycle

| Strict manifest cap | Guide range |
| --- | ---: |
| `homeMaxResults` | 1–120 |
| `maxResponseBytes` | 16,384–5,242,880 bytes |
| `timeoutMs` | 500–30,000 ms |
| `maxConcurrentRequests` | 1–8 |

These are policy inputs. The guide names an independent 25-second native request deadline in the reviewed bridge. It gives no portable signal-based cancellation mechanism, timer requirement, hard JS preemption guarantee, or stable JS-context lifetime. Keep per-context state optional for correctness. Coalesce identical requests, cap distinct pending work, and cache validated metadata briefly. Use IDs or generation checks so late work cannot overwrite newer navigation. A context-local cooldown disappears on recreation. Native scheduling and cancellation require app tests. [Manifest caps](https://synthetiq.uk/modules/#manifest-reference) · [Bridge details](https://synthetiq.uk/modules/#fetchv2-reference)

### Evidence on Player 9.0.112+292

| Evidence | Observed result and scope |
| --- | --- |
| Historical Re:ANIME runtime QA, beta.2/3 | `fetchv2`, `matchAll`, `normalize`, and `hasOwn` reported present. One Home request returned HTTP 200, 6,592 reported bytes and `text/html` with `MISSING_MAIN`; the device body was not collected. [Transport verification](../../../catalog/reanime-transport-verification.json) |
| Historical Re:ANIME beta.5 | The diagnostic showed `DEADLINE_UNAVAILABLE`, timers unavailable and zero HTTP result. This module deliberately stopped before any fetch. A portable module should operate without JS timers. [Native probe receipt](../../../catalog/reanime-native-probe-verification.json) |
| Historical Re:ANIME beta.6/7 | Manual beta.6 Home displayed genuine cards and artwork. Beta.7's automatic Home, native search and details were still untested in that receipt. The source coalesces one in-flight request per context, latches a failure for the current context, and acknowledges that a native operation can still stall. [Live discovery receipt](../../../catalog/reanime-live-discovery-verification.json) · [Runtime source](../../../src/anime/reanime-live-discovery-runtime.mjs) |
| Historical diagnostic beta.6 | One JSON reader route worked when redirects were enabled. The matching text reader still failed. The native cause and generality remain open. [Device comparison](../../../catalog/bridge-follow-redirects-verification.json) |

## Cross-runtime boundaries

| Host | Verified scope |
| --- | --- |
| Player Reader vs. standalone Books | Player Image/Text uses zero-based paged search with an array result. The public Player text example uses no network. Standalone Books uses one-based `{items,hasMore}`, typed capability-specific handlers, and its own HTTPS host policy and limits even though the bridge bears the same `fetchv2` name. [Player handlers](https://synthetiq.uk/modules/#index-js-and-handler-contract) · [Books handlers and networking](https://synthetiq.uk/books/docs/#required-handlers) |
| Downloads, AniGo, Aroki | Downloads is a declarative GET/POST `.smod.json` interpreter with origin-scoped requests. AniGo uses hosted JSON and parameterized resolver requests. Aroki is an app-owned declarative connector interpreter with host-scoped requests and native redirect/retry policy. Player JS handlers and options do not define these transports. [Downloads](https://synthetiq.uk/modules/downloads/#networking-and-limits) · [AniGo](https://synthetiq.uk/modules/anigo/) · [Aroki](https://synthetiq.uk/modules/aroki/#networking-and-permissions) |
| Kinetiq iOS source snapshot `c63ceaa260bbaa50a8aa8306ca83dc8f9984bc97` | Source inspection shows JavaScriptCore with a serial callback queue, bounded timers, pending handler continuations, handler deadlines, an ephemeral native URLSession, and a native request gate. The transport task is created separately from the handler continuation. `finishCall` drops late handler completions and cancels deadline jobs. A view's task cancellation or handler deadline does not establish cancellation of its native requests. Reading uses a separate host policy and smaller gate. No Apple runtime was exercised here. [ModuleRuntime.swift](https://github.com/Haimiya612/Kinetiq-iOS/blob/c63ceaa260bbaa50a8aa8306ca83dc8f9984bc97/Kinetiq/Features/Modules/ModuleRuntime.swift) |

## Local verification, 2026-12-26

At Ascendancy `a08eef8459b2de059b2a5bdf426581b429f20231` with the existing partner-adapter worktree changes, Node `24.22.3` passed 87 focused tests across `shared-home`, `offset-feed`, `discovery-card-identity`, `reanime-discovery-transport`, `reanime-live-discovery`, `category-a-runtime`, `partner-adapter`, `diagnostic-bridge-control`, and `reanime-discovery-package`, plus seven tests across the Re:ANIME discovery refresh, overhaul and expansion suites. The official text demo's reviewed Node helper passed its 23 assertions, with zero network requests. These tests execute repository JS, generated ZIPs, or a reviewed example under Node with controlled test data. Current Player/Kinetiq native cancellation, provider I/O and physical-device acceptance were not run in this investigation. [Official demo test](https://synthetiq.uk/modules/tools/test_example.cjs) · [Source checksums](sources-runtime.json)
