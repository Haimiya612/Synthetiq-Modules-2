# Primary-first playback bridge

This standalone V4-compatible candidate accepts two explicitly approved resolver callbacks and a media verification callback. It is not connected to Re:ANIME or FlixCloud; it contains no provider URLs or extraction logic. Existing discovery and the signed beta.15 feed remain untouched.

Each resolver must echo the exact title ID, episode ID, number and language and return an explicit status (available, unavailable, unsupported or denied). Available responses carry declared renditions and captions. Within a route, the bridge tries known compatible resolutions in descending order, preferring HLS on equal resolution. It does not claim support for MKV or DASH. It only falls back on an explicit unavailable/unsupported status or a failed compatibility verification. Denial, mismatched identities, unsafe URLs and transport exceptions stop resolution. This prevents accidental cross-language or cross-title playback and access-control recovery. No browser APIs, credentials or automatic network requests.

A live integration requires an approved resolver interface, media origin list and real stream verifier. A browser playback/download button is not proof of authorization or a compatible native media URL. The verification callback must reject denied access rather than translate it to a failed compatibility check. HLS child playlists, segments and captions must be checked as part of approved media verification. The existing original-media FFmpeg controls remain separate evidence.

Run: `node --test tests/playback-bridge.test.mjs tests/signed-playback-bridge.test.mjs`. Current focused portable verification passes 11/11, and the complete repository suite passes 181/181 (0 failures, 0 skipped). The preserved B04 loopback TLS/FFmpeg HLS and MP4 smoke result is synthetic media only. Real provider playback, Synthetiq Player import, native device verification and module publication remain NOT TESTED or BLOCKED as recorded in the evidence files.

## Optional operator-issued signed delivery (B04)

See [B04 signed native delivery compatibility](ascendancy-category-b04.md). Query-bearing URLs remain rejected unless the trusted route explicitly opts in with an origin/path scope and validity policy. Exact signed URLs are passed through unchanged; expiry and supported downstream access remain part of the operator contract. Local signed HLS/MP4 smoke verification is separate from native device and provider acceptance.
