# Native compatibility bridge — local media packager

Development source only. No Synthetiq Player changes, no catalogue changes, no provider-specific media extraction or external deployment.

## Components

- scripts/package-media.py: offline packaging of operator-approved local MKV/MP4 with one H.264 yuv420p video track and an explicitly selected language-tagged AAC audio track. Copies encoded streams to fast-start MP4 and fMP4 HLS, checks encoded stream SHA-256 equality, decodes both to EOF, and optionally converts a language-tagged text subtitle to WebVTT. Emits a fixed-name rendition manifest and per-file checksums. Run in an operator-controlled output directory, with a single writer per output path. Never expose this CLI as an arbitrary remote upload or URL fetch endpoint.
- src/video/packaged-route.mjs: static approved-asset registry route for the existing createPlaybackBridge interface. Validates exact title/episode/number/language and audio metadata, checks the manifest shape and presence of checksums, and supplies HLS/MP4 and optional VTT declarations. It does not fetch or verify the media bytes itself; the existing bridge must receive a real verification callback before deployment. No credentials or arbitrary remote input.
- scripts/test-package-media.py: reproducible original 1080p MKV fixture with two distinguishable test tones and an English SRT cue. Tests both audio variants, both output formats, hash equality, decode to EOF, seek and error cases.
- tests/packaged-route.test.mjs: six fixture checks with the existing generic bridge, including language mismatch, denial, redirects, path rejection and unknown identity.

## Local acceptance

Run with Python 3.11+ and FFmpeg/ffprobe with libx264 and AAC support:

    python3 scripts/test-package-media.py
    node --test tests/packaged-route.test.mjs

The Python test passed using Python 3.13.5 and FFmpeg 7.1.5. Four local output assets decoded to EOF and passed seek at 5s, followed by 2s decode. Original selected encoded video and audio hashes matched across packaging. Three negative cases passed. The six JS checks passed using isolated connector-side evaluation of the exact source and fixture function; the full node test runner and repository-wide checks were not run because a direct GitHub checkout was unavailable (DNS).

## Remaining work

An operator-authorized HTTPS static media origin, trusted registration records, full byte/manifest/segment verification at deployment, actual iPhone playback and a permitted exact-episode source are still needed. This is not a FlixCloud connection or a general-purpose remote proxy. Audio tags are operator-verified metadata, not language detection. The prototype intentionally excludes other codecs, image-based subtitles, DRM, adaptive ladder generation, automatic transcoding, and untrusted concurrent ingestion. The current public beta.15 feed remains unchanged.
