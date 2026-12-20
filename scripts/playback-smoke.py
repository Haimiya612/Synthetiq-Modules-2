#!/usr/bin/env python3
"""Offline-generated, loopback-only VOD format controls. No provider requests."""
import functools
import http.server
import json
import pathlib
import subprocess
import tempfile
import threading


FPS = 24
SAMPLE_RATE = 48000


def run(*args):
    p = subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=90)
    return p.stdout


def decoded_window(source, seek=False):
    """Return decoded frame identities and mono PCM sample count (not just exit status)."""
    out = run("ffmpeg", "-nostdin", "-v", "error", "-xerror",
              *(["-ss", "5"] if seek else []), "-i", str(source),
              *(["-t", "2"] if seek else []), "-map", "0:v:0", "-map", "0:a:0",
              "-c:v", "rawvideo", "-threads:v", "1", "-fps_mode", "passthrough",
              "-c:a", "pcm_s16le", "-ac", "1", "-ar", str(SAMPLE_RATE),
              "-f", "framehash", "-hash", "sha256", "-")
    frames, samples = [], 0
    for line in out.splitlines():
        if not line or line.startswith("#"):
            continue
        stream, _dts, _pts, _duration, size, digest = (v.strip() for v in line.split(",", 5))
        if stream == "0":
            frames.append(digest)
        elif stream == "1" and int(size) % 2 == 0:
            samples += int(size) // 2  # 16-bit mono samples
        else:
            raise ValueError("Unexpected decoder output")
    return frames, samples


def grade(frames, samples, reference, seek):
    if seek:
        # Container timestamp rounding can exclude one edge frame. Never accept
        # missing video, the wrong moment or audio shorter than the 2s window.
        n = len(frames)
        video_ok = n in (2 * FPS - 1, 2 * FPS) and any(
            frames == reference[start:start + n] for start in range(5 * FPS - 1, 5 * FPS + 2))
        audio_ok = samples == 2 * SAMPLE_RATE
    else:
        video_ok = len(frames) == 8 * FPS and frames == reference
        # MPEG-TS/fMP4 may retain AAC priming/padding, at most two AAC access units here.
        audio_ok = 8 * SAMPLE_RATE <= samples <= 8 * SAMPLE_RATE + 2048
    return {"status": "PASS" if video_ok and audio_ok else "FAIL",
            "video_frames": len(frames), "audio_samples": samples,
            "expected_video_content": video_ok, "expected_audio_length": audio_ok}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    report = {}
    with tempfile.TemporaryDirectory(prefix="playback-smoke-") as temp:
        root = pathlib.Path(temp)
        for name in ("ts", "fmp4"):
            (root / name).mkdir()
        original = root / "original.mp4"
        run("ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=24", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "8", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-g", "48", "-keyint_min", "48", "-sc_threshold", "0", "-c:a", "aac", "-movflags", "+faststart", str(original))
        for name, kind in (("ts", "mpegts"), ("fmp4", "fmp4")):
            run("ffmpeg", "-nostdin", "-v", "error", "-i", str(original), "-c", "copy", "-hls_time", "2", "-hls_playlist_type", "vod", "-hls_segment_type", kind, str(root / name / "index.m3u8"))
        reference, samples = decoded_window(original)
        if len(reference) != 8 * FPS or len(set(reference)) != len(reference) or samples != 8 * SAMPLE_RATE:
            raise ValueError("Generated source does not match the fixed 8-second fixture")
        (root / "captions.vtt").write_text("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nOriginal test pattern\n", encoding="utf-8")
        handler = functools.partial(QuietHandler, directory=str(root))
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                base = f"http://127.0.0.1:{server.server_port}/"
                for name, path in (("hls_ts", "ts/index.m3u8"), ("hls_fmp4", "fmp4/index.m3u8"), ("mp4", "original.mp4")):
                    url = base + path
                    info = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-of", "json", url))
                    codecs = {s["codec_type"]: s["codec_name"] for s in info["streams"]}
                    if codecs.get("video") != "h264" or codecs.get("audio") != "aac":
                        raise ValueError(f"Unexpected codecs: {codecs}")
                    report[name] = {"codecs": codecs, "decode_to_eof": grade(*decoded_window(url), reference, False),
                                    "seek_5s_decode_2s": grade(*decoded_window(url, True), reference, True)}
                captions = run("ffmpeg", "-nostdin", "-v", "error", "-i", base + "captions.vtt", "-f", "webvtt", "-")
                if "Original test pattern" not in captions:
                    raise ValueError("Caption cue missing")
                report["webvtt"] = "PASS"
            finally:
                server.shutdown()
                thread.join()
    print(json.dumps({"scope": "generated media over loopback HTTP; not native-device or provider playback", "checks": report}, indent=2))
    return int(any(report[name][check]["status"] != "PASS" for name in ("hls_ts", "hls_fmp4", "mp4")
                   for check in ("decode_to_eof", "seek_5s_decode_2s")))


if __name__ == "__main__":
    raise SystemExit(main())
