# Partner catalogue adapter (V4)

This reusable library is for a provider-operated JSON catalogue or an explicitly approved integration service. It is not a scraper for arbitrary sites, not a real provider, and not a publishable placeholder. The schema below is our proposed interface, not a claim that AnimeOnsen or Re:ANIME supports it.

## Build and configure

Provide a real HTTPS catalogue URL, exact approved media and artwork origins, and a distinct identity allocated by the registry maintainer. The build tool requires a beta version and creates an immutable, reproducible two-file V4 ZIP; it never edits the public catalogue or signs anything. Example command:

```sh
node scripts/build-partner-module.mjs /path/to/approved-provider-config.json /path/to/new-version.zip
```

Configuration fields: `id`, `name`, `moduleVersion` (e.g. `0.1.0-beta.1`), `moduleFamilyId`, `moduleIdentity`, `moduleIdentityNumber`, `catalogueUrl`, `mediaOrigins`, `artworkOrigins`. Keep provider credentials out of configuration and source. No authentication or token-signing flow is implemented by this library. This version accepts canonical lowercase DNS HTTPS origins on the default port only.

The provider must return `schemaVersion: 1` and `titles`, an array of title records. Each title contains a stable `id`, `title`, `description`, optional `image` and `episodes`. An announced title may have an empty episode list. Each episode has an exact `id` unique within the title, a positive `number` (fractions are allowed for intermediate episodes), `title`, and `audio`. Its optional `season` is a positive integer or `0` for specials. Episode numbers must be unique within an effective season. An omitted season counts as season 1 for matching and keeps the existing display label. The Player episode response represents explicit seasons and specials in the title label and retains the original episode number and stable reference.

Playable episodes declare at least one of `sub` or `dub` in `audio`. Use `availability: "unavailable"` with an empty `audio` object for an upcoming or temporarily unavailable episode. It remains navigable as metadata and reports both language flags as false. Each audio entry contains `url`, `streamType` (`hls` or `mp4`), and `subtitles` (an array of `{url,label,lang}`, empty when unavailable). These provider assertions require media verification. Browser player paths, isolated segments, known non-HLS/non-MP4 video suffixes (including Matroska, WebM and MOV), and paths that contradict the declared native stream type are rejected. Extensionless routes still require delivery validation.

The adapter provides search, title details, exact episode lookup, native stream resolution, `discoveryHome`, and one-based `discoveryFeed`. It reads one bounded catalogue (maximum 500 titles, 500 episodes per title and a 1 MiB reported-body limit), rejects duplicate identities and invalid records, coalesces overlapping catalogue reads and refreshes after 60 seconds or explicit playback refresh. For larger sources implement provider-native paging before adopting this library. No `liveHome`: this is VOD, not live television.

The same response may include `discovery: [{id,title,style,titleIds}]`. Only provider-supplied ordering is used. Use `hero` for featured titles, `top10` for an explicitly ranked list, and `poster` for update or genre feeds. `titleIds` must reference entries in `titles`; missing and duplicate references are omitted. Non-hero feeds expose one-based pagination, and malformed optional rows do not break ordinary catalogue/search. The complete catalogue remains available even when no editorial data is supplied.

The runtime requests JSON with `followRedirects:true` and calls `response.json()` once, following the owner-confirmed Player diagnostic case 09. It requires a numeric 2xx status and rejects dropped bodies, invalid or excessive reported body sizes, an explicitly reported zero-byte body, invalid JSON, and a known final URL different from the configured endpoint. If optional `bodyDropped` or `finalUrlKnown` metadata is supplied, its value must be boolean; omitted metadata remains compatible. A stale `finalUrl` is ignored only when `finalUrlKnown` is explicitly false or omitted. Exactly 1 MiB is accepted; larger bodies fail. Some bridge revisions omit optional size or final URL metadata. The redirect check is post-request and the adapter is for anonymous catalogues. A 429 defers further requests until the supplied `Retry-After` delay-seconds (including zero) or HTTP-date. HTTP-date parsing accepts IMF-fixdate, RFC 850, and asctime forms as required by [RFC 9110 §5.6.7](https://www.rfc-editor.org/rfc/rfc9110#section-5.6.7); RFC 850 two-digit years use the specified 50-year rule. Invalid dates use the 60-second default. An elapsed date permits the next explicit refresh immediately. The adapter can serve a still-valid cache during this interval. A required refresh returns a rate-limit error without starting an automatic retry.

Stream responses accept explicitly allowed HTTPS origins and HLS/MP4 formats. Stream and subtitle URLs with query tokens require a separate authorized resolver. Subtitle URLs must not point at known HTML, manifest, segment or video-media extensions. Verify the complete playlist and segment delivery chain separately before publication. Playback resolves the exact requested title, episode and audio language.

## Acceptance

Run `node --test tests/partner-adapter.test.mjs tests/module-packaging.test.mjs`, then the full repository `npm test` and `npm run check`. The fixture ZIP is generated in temporary storage and never published. Run the official static module tester, real provider transport and full media decode/seek, validate artwork and captions, then request the owner’s iOS acceptance. Preserve the existing signing identity, immutable bundles, main feed and diagnostic module. No remote CI.

AnimeOnsen is still blocked at its authenticated catalogue and unverified compatible media delivery. Re:ANIME is a separate candidate; its public homepage describes third-party media hosting. No approved native playback interface has been established. This library supplies a concrete integration target rather than guessing either provider’s endpoints.

## Packaged fixture transport boundaries

The packaged fixture route requires a numeric 2xx status and rejects dropped, invalid, empty or oversized reported manifest bodies before reading JSON. Missing optional bridge body-size, body-drop and final-URL metadata remains compatible; supplied body-drop and final-URL-known flags must be booleans. Unknown final-URL metadata does not make a stale URL authoritative. Exactly 65,536 reported bytes are accepted. HTTP 401/403 remains a distinct denied result. Current portable fixture coverage for the packaged route is included in `tests/packaged-route.test.mjs`; it is not Player or physical-device certification.
