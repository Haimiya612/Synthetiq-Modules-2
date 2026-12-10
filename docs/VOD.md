# On-demand track

Live-TV feature development is paused. Existing three published IPTV modules and both staged IPTV ZIPs are preserved. IPTV live network checks are manual-dispatch only; offline regression checks remain on pushes.

The 63 original candidates with a movie/series/aggregate/fork category are tracked in `catalog/vod-qualification.json`. Category labels are not evidence of source authorization. No candidate is marked implemented merely because the shared runtime exists.

`src/vod-runtime.mjs` implements a local V3 reference catalogue with title and episode references, search, movie/series/anime metadata, language selection, bounded requests, clear HLS and MP4 checks, and flat stream results. It does not derive arbitrary external media URLs. The movie reference module is a supplemental QA package outside the original 78. It uses three Blender Foundation open films with license attribution, served through explicitly licensed Internet Archive copies. Synthetic fixtures remain test-only; the separate Morevna package uses two actual episodes.

Morevna's creator-published CC BY-SA anime series has a published beta ZIP with creator-uploaded archive media. No synthetic episode is included in the shipped catalogue.

Run `npm run build:vod`, `npm run check:vod`, `npm run probe:vod`, `npm test`. The real MP4 probe checks bounded byte-range responses and ISO BMFF signature, not actual device decoding. Both on-demand packages are supplemental and are not advertised as original candidates or native-playback verified.

## Archive-backed VOD and anime beta

The first VOD probe returned HTTP 403 for all three Google sample URLs; the reference module is not published on that basis. Version 0.1.1-beta.1 uses three CC BY 3.0 archive copies instead. Morevna is a new supplemental anime beta with only its real released episodes 3 and 4 from creator-uploaded Internet Archive records. Episode 3 has Russian and English audio; episode 4 only advertises Russian audio. English/German or English/Spanish community SRT tracks are pinned to the creator repository commit df5af1600a9fb11e30d77f8e5486e0b4bb327398. No fake episode 1 or 2. Media files are not included in the ZIP. Direct archive storage hosts are fixed in the snapshot; publisher-side relocation will require a new version. Device playback remains untested. All original 78 candidates remain separate from these supplemental modules.

## Publication qualification

Run [48393432106](https://github.com/Haimiya612/Synthetiq-Modules-2/actions/runs/48393432106) passed 26 Node tests, reproducible ZIP checks, all 6 MP4 prefix probes and all 4 SRT downloads. The two exact tested blobs are published in modules/ and indexed with the CI-calculated SHA-256 values. The previous staging ZIPs are preserved. No IPTV package version or inventory record is changed.

## Scope change — 2026-12-09

FMHY's Anime Streaming subsection is now the only active research/implementation track. General film, series and live TV are paused. No packages have been removed or changed. See catalog/anime-streaming.json for candidate classifications and eligibility; directory/search tools are not video adapters. An authorized media interface and native playback testing remain necessary before publishing any newly collected provider.


## Morevna 0.1.1-beta.1 — native playback contract repair

The published anime package now returns the exact reviewed direct MP4 URL, `streamType: "mp4"`, separate empty playback headers, `isLive: false` and documented subtitle descriptors (`lang`, `kind`, `headers`). The text-only fetchv2 bridge is not used to retrieve binary media. Prior title IDs and episode references are deliberately preserved for history compatibility. The movie runtime and old archives are unchanged. The new package was promoted from the exact tested staging blob; see [verification](../catalog/morevna-native-verification.json). Three media variants each passed independent FFmpeg audio/video decoding at 0 and 60 seconds, and all 38 tests, reproducible archive and official static checks passed. This is not an app import, full EOF, native seek/pause/resume or physical-device certification.
