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

Reproduce from repository root with Python 3 and FFmpeg/FFprobe with libx264:

    python3 -B scripts/test-playback-smoke.py
    python3 -B scripts/playback-smoke.py

Tested with Python 3.12.16 and FFmpeg/FFprobe 7.1.6. Two fixture-grading unit
tests passed, including wrong moment, zero and truncated output controls.
`npm test`: 210/210; `npm run check`: signed catalogue with one module OK.
App import, native playback, live-provider media, alternate-audio switching,
caption selection/rendering, and physical-device seeking: not tested here.
