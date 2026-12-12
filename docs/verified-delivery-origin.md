# Compatibility bridge V2: verified delivery origin

This is an operator-controlled loopback QA origin, not a public production server. It serves only explicitly registered prepared-media packages. It is not a remote fetcher, a FlixCloud integration or an access-control workaround. No catalogue or Player modifications.

Before startup, the origin verifies all registered package file SHA-256 digests and restricts playlist references to declared local init and segment files. It serves HLS, MP4, fMP4 segments, JSON and VTT with explicit MIME types, HEAD and single-byte-range GET support. It rejects missing routes, queries, unregistered assets and invalid ranges. Files must be immutable and owned by a trusted operator; file identity is checked before each response. This is not a hostile-local-writer security boundary. The built-in Python server binds only to loopback; a hardened production static origin or reverse proxy with rate limits, valid public TLS, read-only storage and explicit authorization is required before external deployment. No credentials, uploads or arbitrary URL input are accepted.

## Run

`python3 scripts/serve-packaged.py --asset /fixture/sub /path/to/packaged/sub --asset /fixture/dub /path/to/packaged/dub --port 8080`

Optional `--cert` and `--key` enable local TLS. Do not reuse the short-lived QA certificate for public delivery.

## Acceptance

`python3 scripts/test-serve-packaged.py /path/to/fixture-root`

The fixture root contains the sub and dub packages generated with scripts/package-media.py from the original two-track H.264/AAC fixture described in scripts/test-package-media.py. The SUB fixture includes a text caption, DUB does not. Requires FFmpeg/ffprobe, OpenSSL, Python 3 and Node 22. The test generates a local trust anchor, checks file hashes over actual HTTPS, tests valid and invalid ranges, HEAD, missing assets and concurrent requests, and decodes and seeks all four video outputs with TLS verification enabled. The Node integration harness uses exact existing bridge and route libraries with a test-only logical origin mapped to the loopback TLS server. Its verifier hashes the actual fixture bytes. It is not a production resolver or evidence of iOS Player playback.

## Remaining

A publicly reachable approved media origin and permitted provider-delivered media are still needed. The V4 runtime and published beta.15 feed have not changed. Physical-device playback and full repository regression are not verified.
