# Testing and validation

Record each check as PASS, FAIL, PARTIAL, NOT TESTED or BLOCKED, with source authorization, exact package/hash, test commands, target app/OS, asset and episode/language identity, and a redacted receipt. Use the repository [AGENTS.md](../../../AGENTS.md) for the local testing and publishing rules. [Official release checklist](https://synthetiq.uk/modules/#validation-and-release-checklist)

| Stage | Required evidence |
| --- | --- |
| Syntax and package | Check the manifest, module identity/version, entry and JS syntax. Inspect ZIP member paths, duplicates and extra files, run integrity checks, and hash the final exact bytes. Verify catalogue compatibility against that same artifact. |
| Static contract | Run the inspected official tester pinned to `b4686e8c` with `node bin/synthetiq-module-tester.js /absolute/path/module.zip --json`. Its `CONTRACT_ONLY` label describes ZIP/manifest checks, syntax compilation and source-pattern detection for exports. Its own code limits inspection to 20 MiB archive, 10 MiB uncompressed and 50 files. It accepts V3+. Use the target app for full import validation. [Static tester source](https://github.com/kas021/synthetiq-module-tester/tree/b4686e8c592a1e73eb0c940f4cc7730bf745dac3) |
| Simulated runtime | Execute the exact selected package or source in a controlled harness. Cover search, discovery and fallback, paging, details/episode/language continuity, bad responses, rate limits, expired and denied access, and cancellation behavior where supported. A mocked native bridge only establishes behavior exercised by that mock. |
| Media validation | Verify each authorized delivery route, origin and response, exact identity, real codec/format, all necessary HLS resources or file/range bytes, decoded A/V startup, later playback, seek and EOF. For captions verify a known cue and timing. Exact track identity, alternate audio and native rendering require the target app. |
| App import and native playback | Use the exact app, platform and package or definition, with an isolated profile. Import/activate and exercise search/discovery, expected content selection and native playback, then seek, pause/resume, later playback/EOF and reopen. Check origin request logs when headers/expiry are involved. For physical-device evidence record the actual hardware and OS build when available. Run simulated runtime and reference decoder checks as additional stages. |
| Downloads / offline | Where documented and supported, test media admission, full transfer, published file, correct audio/captions, offline reopen/play, pause, retry and background/relaunch on each native target. A resolved URL, complete loopback transfer or an installed catalogue alone does not establish offline playback. |

## Exact local controls on 2026-12-26

The checked-in eight-second gate at repository baseline `a08eef8459b2de059b2a5bdf426581b429f20231` (`scripts/playback-smoke.py` Git blob `e45d18173a41f553e61cdb1a7d97808683c993eb`) generates one 320×180 H.264/AAC original with deterministic moving frames and a 48 kHz mono tone. It serves TS HLS, fMP4 HLS and fast-start MP4 over loopback HTTP. It compares all 192 decoded frame hashes to the generated reference and requires a 5-second input seek to return the intended 47–48 frames and exactly 96,000 mono PCM samples for the next two seconds. It also checks a standalone WebVTT cue. [Gate](../../../scripts/playback-smoke.py) · [Grading unit tests](../../../scripts/test-playback-smoke.py) · [Historical decoder comparison](../../ascendancy-owned-playback-control.md)

| Control | EOF on both decoders, frames / PCM samples | 5s seek / 2s decode on system `7.1.5-0+deb13u1` | Same seek on pinned `n8.0` |
| --- | ---: | --- | --- |
| Eight-second MPEG-TS HLS | PASS 192 / 385,024 | PASS 47 / 96,000 | PASS 47 / 96,000 |
| Eight-second fMP4 HLS | PASS 192 / 385,024 | **FAIL 0 / 0** (gate exit 1) | PASS 47 / 96,000 |
| Eight-second direct MP4 | PASS 192 / 384,000 | PASS 48 / 96,000 | PASS 48 / 96,000 |
| Guide's separate 12-second MPEG-TS HLS | PASS 288 / 577,536 | PASS 47 / 96,000 | PASS 47 / 96,000 |
| Guide's separate 12-second fMP4 HLS | PASS 288 / 577,536 | **FAIL 0 / 0** | PASS 47 / 96,000 |

The eight-second runs used Python 3.12.14, the same FFmpeg 7.1.5 generator and the same whole-fixture SHA-256 `f5e88129631ccc2dbfd6d28105471d84fffe7414e1f745486e1bf850fdaed930`. The alternate stream decoder and probe were built from upstream `n8.0` commit `140fd653aed8cad774f991ba083e2d01e86420c7`. The raw reports' SHA-256 values are `0e5bc9a59b8ff7dcde37e7203a0767959f2334d528b86944789aa25e183f7fdd` (stock) and `6ce5f16fc2bd074816937d24845684b362e2be0dea4284b434c0c7c8f0b498cb` (pinned). The WebVTT check passed on both decoders and both fixture-grading unit tests passed. [Upstream source archive](https://codeload.github.com/FFmpeg/FFmpeg/tar.gz/140fd653aed8cad774f991ba083e2d01e86420c7) · [Source and receipt ledger](sources-playback.json)

The guide's independently generated TS/fMP4 fixtures used the embedded FFmpeg commands and verified the seek frame window against that rendition's full decode. Both decoders used the very same generated files (whole-fixture SHA-256 `cf8b90ae501a7911fa7ff3c226b6d2afc42107275560cafa5358dcd70064c833`). The guide's exact manifest and JS from Markdown passed Node 24.22.3 syntax, ZIP CRC and the pinned tester with `CONTRACT_ONLY` and `PLAYBACK_UNVERIFIED`. The privately built two-file ZIP had SHA-256 `b3361ae1f63a73e8ffa60c5697d0bf8c30817f6cbb88bc4b751761a701de4f50` in this local run. The mocked handler run checked both playable route declarations, exact identity, empty search and six rejection cases. The four targeted bridge suites passed 15/15. [Official HLS example](https://synthetiq.uk/modules/#working-video-module-original-mpeg-ts-and-fmp4-test-streams)

```sh
python3 -B scripts/test-playback-smoke.py
python3 -B scripts/playback-smoke.py
python3 -B scripts/playback-smoke.py --decoder-dir /path/to/decoder/bin
node --test tests/packaged-route.test.mjs tests/playback-bridge.test.mjs tests/signed-playback-bridge.test.mjs tests/external-only-native-separation.test.mjs
```

In the earlier comparison at `ec89f7ca8687fa8bbd748dd3f19c851531416b48`, the matched fixture digest `e93a5aba36b8ad81cc71e9f891e483d2d8fdc88c156a40c736672bf2c56080cb` passed fMP4 seek with upstream `n8.0` (`140fd653aed8cad774f991ba083e2d01e86420c7`, 47 frames/96,000 samples) and failed at zero/zero with `7.1.6`. Reverting the MOV position-zero reset on the comparison build also produced zero output. Preserve those results with their exact tool/input digest. The fail/pass distinction is a reference-decoder result, and iOS seeks still require their own test. [Historical receipt and causal comparison](../../ascendancy-owned-playback-control.md) · [Upstream patch rationale](https://ffmpeg.org/pipermail/ffmpeg-devel/2024-November/335634.html)

### Historical harness limitation

`catalog/reanime-playback-format-controls.json` and the older compatibility-bridge, TLS and Nginx receipts include seek verdicts from scripts that sent output to FFmpeg's null muxer and relied on its process status. Treat those seek checks as **PARTIAL** output evidence. Their successful transport, hash and HEAD/range checks still describe the probes that actually ran. A seek gate must observe expected decoded frames and audio samples, including an explicit nonempty-window and correct-time check. [Early format control receipt](../../../catalog/reanime-playback-format-controls.json) · [Earlier TLS receipt](../../../catalog/reanime-delivery-origin-verification.json) · [Nginx staging receipt](../../staged-media-origin.md)

### App and device status in this pass

- Player application import, application playback and physical-device playback were **NOT TESTED** during this run. Historical owner-reported `9.0.112+292` evidence remains available for the specific diagnostics and exact builds. [Native playback](NATIVE_PLAYBACK.md)
- Actual live HLS, target-device caption rendering/switching, alternate audio, public-origin delivery, Player module downloads and offline reopens are **NOT TESTED** for these controls. Current provider media verification is **BLOCKED** wherever the qualified authorized interface and exact cleared asset are absent. [Subtitles and downloads](SUBTITLES_AND_DOWNLOADS.md)
- On encountering a login challenge or an unsupported extraction requirement, record the observed reason and continue with the next eligible provider. Use only original or explicitly authorized assets for fixture and candidate tests. [Repository instructions](../../../AGENTS.md)
