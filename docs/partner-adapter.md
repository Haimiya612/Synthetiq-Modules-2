# Partner catalogue adapter (V4)

This reusable library is for a provider-operated JSON catalogue or an explicitly approved integration service. It is not a scraper for arbitrary sites, not a real provider, and not a publishable placeholder. The schema below is our proposed interface, not a claim that AnimeOnsen or Re:ANIME supports it.

## Build and configure

Provide a real HTTPS catalogue URL, exact approved media and artwork origins, and a distinct identity allocated by the registry maintainer. The build tool requires a beta version and creates an immutable, reproducible two-file V4 ZIP; it never edits the public catalogue or signs anything. Example command:

```sh
node scripts/build-partner-module.mjs /path/to/approved-provider-config.json /path/to/new-version.zip
```

Configuration fields: `id`, `name`, `moduleVersion` (e.g. `0.1.0-beta.1`), `moduleFamilyId`, `moduleIdentity`, `moduleIdentityNumber`, `catalogueUrl`, `mediaOrigins`, `artworkOrigins`. Keep provider credentials out of configuration and source. No authentication or token-signing flow is implemented by this library. This version accepts canonical lowercase DNS HTTPS origins on the default port only.

The provider must return `schemaVersion: 1` and `titles`, an array of title records. Each title contains a stable `id`, `title`, `description`, optional `image` and `episodes`. Each episode contains stable `id`, positive distinct `number`, `title` and `audio` with at least one of `sub` or `dub`. Each audio entry contains `url`, `streamType` (`hls` or `mp4`), and `subtitles` (array of `{url,label,lang}`; use an empty array if none). These are provider assertions, not playback evidence. Use actual availability, not guessed language flags. Never put a browser player or an isolated media segment in `url`.

The adapter provides search, title details, exact episode lookup, native stream resolution, `discoveryHome`, and one-based `discoveryFeed`. It reads one bounded catalogue (maximum 500 titles, 500 episodes per title and a 1 MiB reported-body limit), rejects duplicate identities and invalid records, coalesces overlapping catalogue reads and refreshes after 60 seconds or explicit playback refresh. For larger sources implement provider-native paging before adopting this library. No `liveHome`: this is VOD, not live television.

The same response may include `discovery: [{id,title,style,titleIds}]`. Only provider-supplied ordering is used. Use `hero` for featured titles, `top10` for an explicitly ranked list, and `poster` for update or genre feeds. `titleIds` must reference entries in `titles`; missing and duplicate references are omitted. Non-hero feeds expose one-based pagination, and malformed optional rows do not break ordinary catalogue/search. The complete catalogue remains available even when no editorial data is supplied.

The runtime requests JSON with followRedirects:true and calls response.json() once, following the owner-confirmed Player diagnostic case 09. It rejects non-2xx responses, dropped or oversized bodies, invalid JSON, and a known final URL different from the configured endpoint. It does not attempt access-control recovery. It accepts only explicitly allowed HTTPS origins and HLS/MP4 formats. Stream URLs must not contain query tokens; tokenized providers need a separately authorized resolver and correctly scoped credentials. The library does not validate HLS child playlist or segment origins at runtime: the integrator must verify the authorized delivery chain before publication. No alternate title, audio language or DASH substitution.

## Acceptance

Run `node --test tests/partner-adapter.test.mjs tests/module-packaging.test.mjs`, then the full repository `npm test` and `npm run check`. The fixture ZIP is generated in temporary storage and never published. Run the official static module tester, real provider transport and full media decode/seek, validate artwork and captions, then request the owner’s iOS acceptance. Preserve the existing signing identity, immutable bundles, main feed and diagnostic module. No remote CI.

AnimeOnsen is still blocked at its authenticated catalogue and unverified compatible media delivery. Re:ANIME is a separate candidate; its public homepage describes third-party media hosting. No approved native playback interface has been established. This library supplies a concrete integration target rather than guessing either provider’s endpoints.
