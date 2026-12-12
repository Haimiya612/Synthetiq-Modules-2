# Compatibility bridge V3 — Nginx origin staging

Development source only; no actual public deployment, no Player or catalogue change. Use only locally prepared, operator-approved immutable assets. This is not a provider downloader or proxy.

Stage a new immutable release directory using `scripts/stage-media-origin.py`. It rechecks source packages with the V2 verifier, copies only approved resources, checks the copies again, writes a local SHA-256 asset lock (including manifests) and generates a dedicated Nginx server block. The lock and config are outside the served root. No certificates are copied. The default listener is loopback.

Example (operator-owned domain and existing certificate paths):

    python3 scripts/stage-media-origin.py --asset /fixture/sub /path/to/sub --asset /fixture/dub /path/to/dub --output /srv/media/release-001 --host media.example --cert /path/to/cert.pem --key /path/to/key.pem

Inspect the generated configuration before including it in a dedicated Nginx deployment. Run nginx -t before reload. Keep the release root read-only to the server and untrusted users, retain the lock separately as a trusted deployment artifact, and supply actual public TLS, domain, access policies, capacity/rate limits, monitoring and network configuration before serving outside loopback. A single trusted staging writer is assumed. The generated server block permits GET/HEAD to exact registered resources and denies other routes and query strings; it does not provide authorization, hostile-local-writer protection or production hardening on its own.

After deploying to an explicitly approved origin, independently verify all remote bytes against the original local lock:

    python3 scripts/verify-media-origin.py https://media.example /srv/media/release-001/asset-lock.json

The verifier uses trusted TLS, streams each declared resource, checks length and SHA-256, rejects redirects and non-200 responses, and does not discover arbitrary URLs. It intentionally downloads every registered resource for offline acceptance; not for per-play runtime use. The lock must be trusted, not obtained from the same untrusted origin.

Local test: `python3 scripts/test-staged-origin.py /path/to/fixture-root` with the original SUB/DUB prepared fixture packages. Tested with Nginx 1.26.3, the exact prior V4 JavaScript source and generated original media. Thirteen files matched; all four HLS/MP4 outputs decoded and sought over locally trusted TLS. Range, HEAD, method and path rejections, wrong lock, corrupted package and existing-output rejection passed. This does not establish a public deployment, FlixCloud input, or native iPhone playback. Full repository regression remains blocked by direct checkout DNS.
