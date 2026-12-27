# Synthetiq Player SDK: anime video adapters

**Compatibility boundary.** The [Player guide](https://www.synthetiq.uk/modules/) describes V9/V9.1 and cites V9.1 source `6fa31c5c`. The target here is **iOS Player 9.0.112+292**. Prior project tests saw a particular HLS fixture play on that build; later owned fMP4 HLS and MP4 startup was owner-reported, not a fully enumerated physical acceptance pass. Provider playback and broader discovery behavior are not established by those controls. The contract number belongs to the package, not the app. No app, media or module code was run for this reference.

## Package and identity

- One versioned ZIP, one enclosing folder, one JSON manifest (convention: `module.json`), local `index.js`. No second JSON, absolute/parent paths, symlinks, credentials or QA data. Keep evidence outside the ZIP.
- Common manifest: `id`, `name`, `contentType: "video"`, integer `contractVersion`, version string `moduleVersion`, `config.runtime: {mode: "local", entry: "index.js"}` and `config.caps`. Optional bases: `config.baseUrl` and `config.apiBaseUrl`.
- Strict caps, all integers: `homeMaxResults` 1–120, `maxResponseBytes` 16,384–5,242,880, `timeoutMs` 500–30,000, `maxConcurrentRequests` 1–8.
- V2 is strict; V3/V4 also require `moduleFamilyId`, `moduleIdentity` (both strings), positive integer `moduleIdentityNumber`, and `releaseTrack` (`stable`, `beta` or `nightly`). Use a registry-assigned identity for a listed module, never the demo's identity. Preserve `id` and that identity block on update, and give new bytes a new version.
- V3 is the baseline. For a discovery-first module choose V4, explicitly opt in and keep basic browsing functional without it. The historical `formatVersion` route is for existing imports, not a way to enable discovery. Explicit `contractVersion` takes precedence for discovery. A manifest accepted by one Player build is not evidence that a different build supports all its flags. [Manifest specification](https://www.synthetiq.uk/modules/#manifest-reference)

## Runtime contract

Export handlers on `globalThis`, returning ordinary JSON data or an async result resolving to it. Do not rely on a browser DOM or Node. Keep references stable across refresh, season, server and language selection.

| Video handler | Input → output |
|---|---|
| `searchResults(query)` | Search the provider's authorized catalogue, not just Home cards. Return cards with `id`, `href`, `title`, `image`; use consistent absolute references; zero matches → `[]`. No page parameter in the documented video signature. |
| `extractDetails(itemRef)` | Return the selected item's identity, title, description and optional art. |
| `extractEpisodes(itemRef)` | Each row needs `number`, `href`, `title`, `subAvailable`, `dubAvailable`. Keep season-specific IDs distinct. Do not advertise missing tracks. |
| `extractStreamUrl(episodeHref, language, bypassCache?)` | Resolve this exact episode and language when played; explicit refresh may pass `true`. A direct URL string is allowed, but prefer `url`, `streamType`, `headers`, `subtitles`, `isLive` in an object. A denied or missing release must not silently play another. |

**Discovery is optional.** With effective contract ≥3 and `config.capabilities.discovery_v1: true`, `discoveryHome()` can supply `sections` (each with `id`, `title`, `style`, `items`; optional `viewAll`); `discoveryFeed(feedId, page)` returns `items`, `page`, `hasMore` starting at page **1**. Maximum 12 sections, 30 cards per section, 8 hero items, 10 top-10 items and 50 cards per feed page. Test page 2 for distinct IDs and truthful termination. No guide guarantee of a particular legacy layout on build 292: test ordinary search/details/episodes if discovery is ignored or fails. Anime catalogue updates do not make a VOD source Live TV. [Handler and discovery contract](https://www.synthetiq.uk/modules/#index-js-and-handler-contract)

## Network and media

`fetchv2(url, headers, method, body, options)` is a **text/metadata** bridge. Use an authorized absolute endpoint, omit bodies for GET/HEAD, default to GET. Headers are plain string maps, not DOM `Headers`. Check `status === 0` (transport), `ok` (HTTP), and `bodyDropped` before awaiting `text()` or `json()`; validate the decoded schema. Only use `finalUrl` as an effective base if `finalUrlKnown`. `followRedirects` defaults to true; `maxBytesHint` is not a hard smaller cap. Do not assume JS timeouts cancel native work. Honor `Retry-After`, stop at access denials and redact sensitive URLs. [Bridge reference](https://www.synthetiq.uk/modules/#fetchv2-reference)

For native media, return the approved absolute HTTPS HLS playlist or a directly playable MP4, with `streamType: "hls"` or `"mp4"`. Supply only required, provider-approved playback headers in the stream object; metadata headers are not inherited. Keep subtitle headers on that track (`url`, `lang`, `label`, `kind`, `headers`). Prefer one adaptive master rather than labeling the same URL with multiple resolutions. A webpage, iframe, `blob:` URL, standalone fragment or DASH manifest is not this contract. A provider with an embed but no supported native route remains unqualified.

For HLS inspect the actual playlist, child (if multivariant), init (fMP4 via `EXT-X-MAP`) and media bytes; TS and fMP4 are different. Preserve relative-URL bases, audio/subtitle renditions and byte ranges. For MP4 check that GET/ranges serve media, then seek on device. Never reconstruct a protected URL, replay a browser session or substitute a fixture for the requested show. [Native requirements](https://www.synthetiq.uk/modules/#native-playback-hls-headers-and-format-requirements)

## Evidence and tools

1. [Prompt Builder](https://www.synthetiq.uk/modules/#module-prompt-builder): choose **Video**, use an authorized, non-tokenized public source URL, and fill in the build, identity and rights evidence. It formats a brief; it does not fetch or certify the source. [Official authoring brief](https://www.synthetiq.uk/modules/agent-prompt.md) · [Complete Markdown guide](https://www.synthetiq.uk/modules/guide.md) (rechecked 2026-12-27 04:20 UTC, HTTP 200, 32,840 bytes; SHA-256 unchanged at `51c8687145831c7d3b21de2e903053943f43f2054d0b5cdbd262625a4b4627fd`). The current guide states that a module must target a rights-cleared source the developer owns, controls, or has permission to integrate; public reachability is not a rights grant, and unauthorized distribution/access-control bypass/protected-media circumvention are excluded. It confirms V3 for ordinary adapters and V4 for intentional discovery, independent of Player app version. The current text-demo ZIP is 1.0.1, SHA-256 `34f4393c9b83b920a5bd3a4d811f06a04779092077ba60c8d6399a3e81b9cd2a`; it is a separate text-only MIT example, not a video adapter.
2. The [TS/fMP4 synthetic VOD example](https://www.synthetiq.uk/modules/#working-video-module-original-mpeg-ts-and-fmp4-test-streams) is CC0, not anime. The [MIT local text example](https://www.synthetiq.uk/modules/example/README.md) shows ZIP layout and ID continuity; it cannot demonstrate streaming.
3. The [pinned inspector](https://github.com/kas021/synthetiq-module-tester/tree/b4686e8c592a1e73eb0c940f4cc7730bf745dac3) checks package and JS structure. Its [version check](https://github.com/kas021/synthetiq-module-tester/blob/b4686e8c592a1e73eb0c940f4cc7730bf745dac3/lib/inspect.js) rejects numbers below 3; accepting 4 does not exercise discovery. Review dependencies before use. `node bin/synthetiq-module-tester.js <zip> --json` is a static test, not a Player invocation.
4. Record package validation, fixture-handler tests, authorized media transport, exact-build import, and physical playback **separately**. For a real provider note the exact title/episode/language and test start, seek, audible track, captions, reopen and EOF. Leave missing stages `UNVERIFIED`; report an unavailable static tester as `TESTER_UNAVAILABLE`. No claim of provider support from discovery alone.

See the [playback route and build-specific evidence matrix](ascendancy-player-playback-routes.md) before assigning a provider candidate.
