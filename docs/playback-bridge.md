# Primary-first playback bridge

This standalone V4-compatible candidate accepts two explicitly approved resolver callbacks and a media verification callback. It is not connected to Re:ANIME or FlixCloud; it contains no provider URLs or extraction logic. Existing discovery and the signed beta.15 feed remain untouched.

Each resolver must echo the exact title ID, episode ID, number and language and return an explicit status (available, unavailable, unsupported or denied). Available responses carry declared renditions and captions. Within a route, the bridge tries known compatible resolutions in descending order, preferring HLS on equal resolution. It does not claim support for MKV or DASH. It only falls back on an explicit unavailable/unsupported status or a failed compatibility verification. Denial, mismatched identities, unsafe URLs and transport exceptions stop resolution. This prevents accidental cross-language or cross-title playback and access-control recovery. No browser APIs, credentials or automatic network requests.

A live integration requires an approved resolver interface, media origin list and real stream verifier. A browser playback/download button is not proof of authorization or a compatible native media URL. The verification callback must reject denied access rather than translate it to a failed compatibility check. HLS child playlists, segments and captions must be checked as part of approved media verification. The existing original-media FFmpeg controls remain separate evidence.

Run: `node --test tests/playback-bridge.test.mjs tests/signed-playback-bridge.test.mjs`. The dedicated playback-bridge suite passed 11/11 after this documentation correction. The full portable suite passed 185/185 (0 skipped) and `npm run check` passed at source checkpoint `342f8f59c8734c16533f997cb5504b8c8ff4975a`; only documentation changed afterward. The preserved B04 loopback TLS/FFmpeg HLS and MP4 smoke result is synthetic media only. Real provider playback, Synthetiq Player import, native device verification and module publication remain NOT TESTED or BLOCKED as recorded in the evidence files.

## Current regression checkpoint — 2026-12-27

The V4 bridge now rejects known HLS/MP4 path mismatches and obvious segment, unsupported-video, manifest, and HTML suffixes before media verification; extensionless routes remain gated by the existing verifier. The focused playback-bridge, signed playback-bridge, packaged-route, and partner-adapter test set passed 40/40. The complete portable suite passed 189/189 with zero skipped, and the disabled catalogue check passed. The exact current revision is recorded in the recovery manifest and Dot handoff. These results validate local contracts only; they do not establish provider playback or native Player acceptance.

## Optional operator-issued signed delivery (B04)

See [B04 signed native delivery compatibility](ascendancy-category-b04.md). Query-bearing URLs remain rejected unless the trusted route explicitly opts in with an origin/path scope and validity policy. Exact signed URLs are passed through unchanged; expiry and supported downstream access remain part of the operator contract. Local signed HLS/MP4 smoke verification is separate from native device and provider acceptance.
