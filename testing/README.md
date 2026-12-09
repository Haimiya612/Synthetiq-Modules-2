# IPTV prototype batch

Two V3 beta ZIPs are in `testing/`, intentionally not in the production catalog. Each contains only its local JSON manifest and index.js.

- IPTV-org Public TV: uses the upstream German source playlist.
- Free-TV Public TV: uses the upstream project's published playlist.

Both use a shared reviewed URL list of 15 German public-broadcaster channels, not arbitrary playlist streams. Only exact reviewed HTTPS URLs present in the fetched playlist are shown. Some channels may be absent from one source. No VPN, proxy, geo-restriction bypass, token generation or DRM handling. Explicit denial stops the attempt. The resolver requires a valid clear HLS master/media playlist, returns the flat label/URL contract, and rejects HTML. HLS validation does not fetch media segments or prove actual playback. The "Live" episode is a compatibility entry, not a series episode; live guide/EPG and native channel switching are not implemented. No artwork is included.

## Build and verification

Run Node 22+: `npm test`, `npm run build:iptv`, `npm run check:iptv`, `npm run check`. The two ZIPs were constructed deterministically from the shared runtime and JSON configuration. The runtime was executed in a JS isolate with mocked fetchv2 responses, 15 assertions per module, and local ZIP header/CRC checks passed. Node CLI, app installation, actual playlist network retrieval and HLS segment playback have not been verified in this delivery. The execution container had DNS failures for external hosts. Current upstream source listings were inspected via GitHub. Do not mark the candidates production-ready or enable the public index without live and app-level verification.

Before release, run the Synthetiq module tester, probe authorized HLS master, variant and segment responses, check playback on both native runtimes, verify source rights and regional restrictions, and generate/review final checksums. The remaining 76 candidates have no implemented adapter in this batch.
