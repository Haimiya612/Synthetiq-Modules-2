# ASCENDANCY: original VOD fixtures, not a provider qualification

Base: `2d1cb60a14c84d192f16f18a4c1649f5650cf042`. Local run: 2026-12-20.
[Official Player guide](https://www.synthetiq.uk/modules/#native-playback-hls-headers-and-format-requirements)
distinguishes TS segments, fMP4 init maps/fragments, reference-decoder checks and target-Player acceptance.

The existing gate generated an eight-second, 24 fps original moving image and
48 kHz mono tone, and remuxed them into TS HLS and fMP4 HLS. It reported PASS
on successful FFmpeg exit, even if `-ss 5 -i <playlist> -t 2` decoded nothing.
The stronger check compares the actual decoded video frame hashes with the
generated source at the expected point and counts actual PCM samples. It prints
the results for every lane and exits nonzero when a window is empty or wrong.
No provider sites, downloads, module changes, credentials or external CI.

| Owned route over loopback HTTP | Full video frames / mono audio samples | 5s input seek, 2s decode | Result |
|---|---:|---:|---|
| MPEG-TS HLS | 192 / 385024 | 47 / 96000 | PASS |
| fMP4 HLS with init map | 192 / 385024 | **0 / 0** | **seek FAIL**, full decode PASS |
| Direct fast-start MP4 | 192 / 384000 | 48 / 96000 | PASS |

WebVTT cue decoded. Each passing full video sequence matched all 192 generated
source frames in order; one frame of timestamp rounding is allowed in the seek
window. The fMP4 input-seek FFmpeg command itself exited 0; the enhanced gate
correctly exited 1. This is specific to this generated fixture, the tested
seek command and local reference decoder. It does not show that fMP4 in
general, an actual iPhone, or a particular provider fails to seek.

## Decoder comparison at `ec89f7ca8687fa8bbd748dd3f19c851531416b48`

The same generated media and same gate were tested with FFmpeg 7.1.6 and a locally
built upstream FFmpeg [`n8.0` tag](https://github.com/FFmpeg/FFmpeg/releases/tag/n8.0)
at commit `140fd653aed8cad774f991ba083e2d01e86420c7`. Both runs reported matching
whole-fixture SHA-256 `e93a5aba36b8ad81cc71e9f891e483d2d8fdc88c156a40c736672bf2c56080cb`.

| Input seek | FFmpeg 7.1.6 | FFmpeg n8.0 |
|---|---:|---:|
| MPEG-TS HLS | PASS: 47 frames / 96000 samples | PASS: 47 / 96000 |
| fMP4 HLS | FAIL: 0 frames / 0 samples | PASS: 47 / 96000 |
| Direct MP4 | PASS: 48 frames / 96000 samples | PASS: 48 / 96000 |

All three full decodes and both WebVTT checks passed. This isolates an FFmpeg
version difference, not bad fixture bytes. The [upstream report and patch rationale](https://ffmpeg.org/pipermail/ffmpeg-devel/2024-November/335634.html)
describe stale MOV fragment and sample state after HLS resets the underlying read
position; the [n8.0 announcement](https://ffmpeg.org/pipermail/ffmpeg-cvslog/2025-August/149746.html)
includes the demuxer reset fix. Use an FFmpeg build with the fix as the
local reference for fMP4 input seek. No changes were made to the fixture or its
frame/audio assertions; a failing reference decoder still fails the gate.
The n8.0 build here is a pinned comparison, not a recommendation to deploy that release.

For a causal check, a second local n8.0 binary was compiled with only the
position-zero reset in `mov_read_packet` disabled. With the identical fixture
digest it returned to 0 frames / 0 samples on the fMP4 seek, without changing
the other checks. The unmodified n8.0 binary passed again on retest.

Reproduce from repository root with Python 3 and FFmpeg/FFprobe with libx264:

    python3 -B scripts/test-playback-smoke.py
    python3 -B scripts/playback-smoke.py
    python3 -B scripts/playback-smoke.py --decoder-dir /absolute/path/to/another/ffmpeg-bin-directory

The last invocation uses the alternate `ffmpeg` and `ffprobe` for inspecting
and decoding the served media. Generation and the local frame identity reference
still use `ffmpeg` on PATH. The report records both tool versions and fixture
digest. Tested with Python 3.12.16; two fixture-grading unit tests passed,
including wrong moment, zero and truncated output controls. `npm test`:
231/231 at ec89f7c; `npm run check`: signed catalogue with one module OK.
App import, native playback, live-provider media, alternate-audio switching,
caption selection/rendering, and physical-device seeking: not tested here.
