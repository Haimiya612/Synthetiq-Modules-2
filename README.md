# Synthetiq Modules 2

Public, beta-only video module repository. Use ONE of these URLs in Kinetiq or another compatible schema-version-1 importer:

- [Experimental index](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/experimental.json) — five real installable beta ZIPs plus the separate 78-provider research inventory.
- [Compatibility index](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json) — the same five beta ZIPs, without candidate metadata. Existing installations can retain this URL.

Both indices are enabled. All published packages are experimental, unsigned community packages; approval in the application is still required. No stable release or actual native-device playback is claimed.

## Coverage

| Module | Version | Snapshot channels |
| --- | --- | ---: |
| IPTV-org Public TV | 0.3.0-beta.1 | 10 |
| Free-TV Public TV | 0.3.0-beta.1 | 7 |
| TVAtlas Public TV (Famelack data) | 0.1.0-beta.1 | 9 |

The snapshot is restricted to public-broadcaster endpoints that passed the previous GitHub Actions HLS variant and media-byte probe and remain present in the relevant upstream list. It avoids fetching large third-party directories at startup or before playback. Geographic and programme access restrictions remain applicable. See [testing notes](testing/README.md).

## Candidate inventory

All 78 unique previously collected providers are retained in [catalog/provider-candidates.json](catalog/provider-candidates.json) and the experimental index's separate `candidates` field. Only implemented ZIPs belong in `modules`; the remaining 75 are not installable. Source authorization, adult-content exclusion, implementation and playback testing remain required for further candidates. Only the FMHY Anime Streaming subsection is the active development track. Movies, general series, and live TV are paused; published packages remain available.

## Development

`npm run build:iptv` rebuilds versioned ZIPs in modules/. `npm run sync` regenerates both indices with checksums. `npm test`, `npm run check`, `npm run check:iptv`, `npm run check:public`, and `npm run probe:iptv` validate offline behavior, package integrity, public downloadability and media samples. Older beta archives are kept in testing/ for reproducibility. No application repositories are changed.

## On-demand development

See [VOD track](docs/VOD.md) and [candidate qualification](catalog/vod-qualification.json). Two supplemental on-demand modules are published: **Open Film Reference** (three films) and **Morevna — Open Anime** (two numbered episodes, original audio, one English dub, four subtitle tracks). They are not counted among the original 78 providers. All six MP4 byte-range probes and four SRT downloads passed the VOD CI run; native device playback remains untested.

## Anime Streaming focus

[Anime Streaming inventory](catalog/anime-streaming.json) captures 70 listed groups from the current FMHY subsection: 58 anime, 7 donghua, 4 directories and 1 multi-site search groups. The experimental index exposes these separately as `animeCandidates`, while preserving the original 78 candidates and all five existing installable modules. No unqualified source is advertised as a working module. Site claims about audio/subtitles are not verified and server delivery remains unknown.

### Direct site inspection

[Direct Anime Streaming audit](docs/ANIME-DIRECT-AUDIT.md): 70 primary pages and 17 directly listed alternates returned HTTP 200. Server-model claims, minimal pages, sample-data and membership findings are recorded separately from verified playback. Search engines were not used. No new anime ZIP was qualified by this landing-page audit.

### Ani.pm catalogue qualification

[Partner catalogue integration](docs/ANIPM-CATALOG.md) implements read-only anime discovery and episode metadata. It remains unpublished as a module: the documented player requires an iframe, native HLS/MP4 is not supplied, and content rights and device compatibility have not been established.

## Official Synthetiq specification

The [official module guide](https://synthetiq.uk/modules/) is the contract reference. See [official contract verification](docs/OFFICIAL-CONTRACT.md) for the pinned upstream ZIP inspector and evidence gates. Static success is not device playback verification.

### Upstream anime cross-reference

[Full upstream review](docs/ANIME-UPSTREAM-REVIEW.md) covers all 70 groups against four pinned repositories. Five name-matched implementations and one related reference are recorded separately from 59 unmatched streaming groups and five discovery-only groups. Static archive checks do not certify playback or authorize publication. Existing installable packages are unchanged.

### Morevna playback contract update

Morevna 0.1.1-beta.1 is published with direct MP4 resolution and documented subtitle metadata. See [exact release evidence](catalog/morevna-native-verification.json). The original licensed catalogue is unchanged; independent sample decodes passed, native device testing is outstanding.

### Active scope: new anime providers only

[New-provider development plan](docs/ANIME-NEW-PROVIDERS.md) supersedes the five-provider focus. The existing upstream matches are excluded from new development; 59 unmatched streaming candidates remain, including six initial qualification priorities. All existing released packages are unchanged.

[Authorized partner V4 runtime](docs/ANIME-PARTNER-V4.md) adds reusable native resolver, discovery and failure handling with synthetic tests. It is not a provider package; all six first-batch candidates remain blocked on approved media access.
