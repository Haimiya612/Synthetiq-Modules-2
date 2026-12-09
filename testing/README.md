# IPTV prototype batch

Two V3 beta ZIPs are in `testing/`, intentionally not in the production catalog. Each contains only its local JSON manifest and index.js.

- IPTV-org Public TV: uses the upstream German source playlist.
- Free-TV Public TV: uses the upstream project's published playlist.

Both use a shared reviewed URL list of 15 German public-broadcaster channels, not arbitrary playlist streams. Only exact reviewed HTTPS URLs present in the fetched playlist are shown. Some channels may be absent from one source. No VPN, proxy, geo-restriction bypass, token generation or DRM handling. Explicit denial stops the attempt. The resolver requires a valid clear HLS master/media playlist, returns the flat label/URL contract, and rejects HTML. HLS validation does not fetch media segments or prove actual playback. The "Live" episode is a compatibility entry, not a series episode; live guide/EPG and native channel switching are not implemented. No artwork is included.

## Build and verification

Run Node 22+: `npm test`, `npm run build:iptv`, `npm run check:iptv`, `npm run check`. The two ZIPs were constructed deterministically from the shared runtime and JSON configuration. The runtime was executed in a JS isolate with mocked fetchv2 responses, 15 assertions per module, and local ZIP header/CRC checks passed. Node CLI, app installation, actual playlist network retrieval and HLS segment playback have not been verified in this delivery. The execution container had DNS failures for external hosts. Current upstream source listings were inspected via GitHub. Do not mark the candidates production-ready or enable the public index without live and app-level verification.

Before release, run the Synthetiq module tester, probe authorized HLS master, variant and segment responses, check playback on both native runtimes, verify source rights and regional restrictions, and generate/review final checksums. The remaining 76 candidates have no implemented adapter in this batch.

## 0.2.0-beta.1

Both modules now include reviewed public broadcaster endpoints in Germany, Spain and France. IPTV-org loads its DE, ES and FR playlists with bounded concurrency; Free-TV uses its worldwide playlist but displays only exact configured public broadcaster URLs. Country codes are searchable. Upstream snapshots parsed in the isolated runtime: iptv-org-public-tv-v1 22 channels; free-tv-public-tv-v1 14 channels. The 15 prior runtime fixture assertions passed for each new ZIP's generated source. Older ZIPs remain available for rollback.

`npm run probe:iptv` checks HTTPS HLS master/variant playlists and the first 4096 bytes of an MPEG-TS or fMP4 media segment, rejects HTML, does not follow redirects, and stops on unapproved cross-origin references or encryption. It reports access denial and network failures separately. Results are not a guarantee of decoder/device playback. A GitHub Actions workflow is provided if repository workflow permissions permit it. The public index remains disabled.

## 0.2.1-beta.1

The first GitHub-hosted live report (run 48363029488) verified five actual MPEG-TS segment samples, recorded eight HTTP 403 responses and identified ten probe failures (nine redirects and one manifest size limit). The follow-up adds bounded same-origin redirect support and raises the HLS manifest cap to 2 MB. Cross-origin redirects remain blocked and are diagnosed separately; no regional or access restriction is bypassed. All 18 runtime fixture assertions per beta passed in an isolated JS environment. The updated GitHub Actions run must be checked before inferring additional live coverage.

## 0.3.0-beta.1 — experimental public index

Two enabled beta entries are published in `experimental.json` and mirrored in `repository.json`. Packages reside in `modules/`; older packages are retained under `testing/`. The versioned snapshot contains only the intersection of previous successful media samples (Actions run 48363892332) and each upstream's current listings. Counts: iptv-org-public-tv-v1 10; free-tv-public-tv-v1 7. This avoids large directory downloads during browsing and playback. The experimental document retains the 78 research candidates separately from its two real packages. Native playback and app installation remain unverified. No bypass of access restrictions is attempted.

## TVAtlas data prototype

An unofficial TVAtlas-upstream adapter uses the MIT-licensed Famelack JSON dataset documented on TVAtlas's methodology page. The versioned snapshot contains nine exact public broadcaster URLs and includes upstream copyright and source blob references inside index.js. Four channels (DW English, Arabic, Spanish and France 24 French) are new to this repository. No third-party player or site is embedded. The package is staged in modules/ for CI, not advertised in either installable index until live media checks pass.

### TVAtlas upstream live qualification

GitHub Actions run 48387514633 passed all 18 Node tests, reproducible ZIP checks, and 15/15 distinct HLS endpoint probes (including the nine TVAtlas-data endpoints). The beta package is now published in both public indices using the CI-generated SHA-256. Native device testing remains required. The adapter is unofficial and uses the public Famelack data source documented by TVAtlas, not a private TVAtlas API.

## Global Free TV / IPTV Web upstream beta candidates

Two independently configured public-broadcaster snapshot adapters were staged. Global Free TV explicitly documents IPTV-org as its news upstream; IPTV Web links its country-page contribution workflow to IPTV-org. Both use exact upstream-listed direct HTTPS broadcaster endpoints only. These are restricted unofficial selections, not copies of either site's full catalogue. The existing published packages remain byte-identical. New endpoints must pass the live HLS probe before index publication.
