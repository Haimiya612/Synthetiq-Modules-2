"""Decode and grade the repository's original eight-second transport controls."""

import subprocess


FPS = 24
SAMPLE_RATE = 48000


def run(*args):
    result = subprocess.run(args, check=True, capture_output=True, text=True, timeout=90)
    return result.stdout


def decoded_window(source, seek=False, decoder="ffmpeg", input_options=()):
    """Return decoded frame identities and the number of mono PCM samples."""
    output = run(decoder, "-nostdin", "-v", "error", "-xerror", *input_options,
                 *(["-ss", "5"] if seek else []), "-i", str(source),
                 *(["-t", "2"] if seek else []), "-map", "0:v:0", "-map", "0:a:0",
                 "-c:v", "rawvideo", "-threads:v", "1", "-fps_mode", "passthrough",
                 "-c:a", "pcm_s16le", "-ac", "1", "-ar", str(SAMPLE_RATE),
                 "-f", "framehash", "-hash", "sha256", "-")
    frames, samples = [], 0
    for line in output.splitlines():
        if not line or line.startswith("#"):
            continue
        stream, _dts, _pts, _duration, size, digest = (field.strip() for field in line.split(",", 5))
        if stream == "0":
            frames.append(digest)
        elif stream == "1" and int(size) % 2 == 0:
            samples += int(size) // 2
        else:
            raise ValueError("Unexpected decoder output")
    return frames, samples


def grade(frames, samples, reference, seek):
    if seek:
        # Container timestamp rounding can exclude one edge frame. The actual
        # two-second interval must still have the expected video and audio.
        count = len(frames)
        video_ok = count in (2 * FPS - 1, 2 * FPS) and any(
            frames == reference[start:start + count] for start in range(5 * FPS - 1, 5 * FPS + 2))
        audio_ok = samples == 2 * SAMPLE_RATE
    else:
        video_ok = len(frames) == 8 * FPS and frames == reference
        # Transport remuxes may retain the fixture's AAC priming/padding.
        audio_ok = 8 * SAMPLE_RATE <= samples <= 8 * SAMPLE_RATE + 2048
    return {"status": "PASS" if video_ok and audio_ok else "FAIL",
            "video_frames": len(frames), "audio_samples": samples,
            "expected_video_content": video_ok, "expected_audio_length": audio_ok}


def check_routes(reference_source, routes, decoder="ffmpeg", input_options=()):
    """Grade an MP4 and playlist against their matching local original fixture."""
    reference, samples = decoded_window(reference_source, decoder=decoder)
    if len(set(reference)) != 8 * FPS or grade(reference, samples, reference, False)["status"] != "PASS":
        raise ValueError("Prepared source does not match the fixed eight-second fixture")
    report = {}
    for name, source in routes.items():
        checks = {}
        for check, seek in (("decode_to_eof", False), ("seek_5s_decode_2s", True)):
            try:
                frames, samples = decoded_window(source, seek=seek, decoder=decoder, input_options=input_options)
                checks[check] = grade(frames, samples, reference, seek)
            except subprocess.CalledProcessError as error:
                checks[check] = {"status": "FAIL", "decoder_exit_code": error.returncode,
                                 "diagnostic": (error.stderr or "Decoder returned no diagnostic").strip()[-600:]}
            except subprocess.TimeoutExpired:
                checks[check] = {"status": "FAIL", "diagnostic": "Decoder exceeded the 90-second test deadline"}
        report[name] = checks
    return report


def failures(report):
    return [f"{language}/{route}/{check}" for language, routes in report.items()
            for route, checks in routes.items() for check, evidence in checks.items()
            if evidence["status"] != "PASS"]
