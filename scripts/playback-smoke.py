#!/usr/bin/env python3
"""Offline-generated, loopback-only VOD format controls. No provider requests."""
import functools
import http.server
import json
import pathlib
import subprocess
import tempfile
import threading


def run(*args):
    p = subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=90)
    return p.stdout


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
                    run("ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", url, "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-")
                    run("ffmpeg", "-nostdin", "-v", "error", "-xerror", "-ss", "5", "-i", url, "-t", "2", "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-")
                    report[name] = {"codecs": codecs, "decode_to_eof": "PASS", "seek_5s_decode_2s": "PASS"}
                captions = run("ffmpeg", "-nostdin", "-v", "error", "-i", base + "captions.vtt", "-f", "webvtt", "-")
                if "Original test pattern" not in captions:
                    raise ValueError("Caption cue missing")
                report["webvtt"] = "PASS"
            finally:
                server.shutdown()
                thread.join()
    print(json.dumps({"scope": "generated media over loopback HTTP; not native-device or provider playback", "checks": report}, indent=2))


if __name__ == "__main__":
    main()
