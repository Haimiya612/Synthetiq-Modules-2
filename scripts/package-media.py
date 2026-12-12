#!/usr/bin/env python3
"""Package explicitly authorized local media into verified native VOD assets."""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import tempfile


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True, timeout=600).stdout


def probe(path):
    return json.loads(run('ffprobe', '-v', 'error', '-protocol_whitelist', 'file',
                          '-format_whitelist', 'matroska,webm,mov,mp4,m4a,3gp,3g2,mj2',
                          '-show_streams', '-show_format', '-of', 'json', str(path)))


def packet_hash(path, maps):
    args = [x for m in maps for x in ('-map', m)]
    return run('ffmpeg', '-nostdin', '-v', 'error', '-protocol_whitelist', 'file',
               '-i', str(path), *args, '-c', 'copy', '-f', 'streamhash', '-hash', 'sha256', '-').strip()


def package(source, output, title, episode, number, language, audio_index, audio_language, subtitle_index=None):
    source, output = pathlib.Path(source).resolve(strict=True), pathlib.Path(output).absolute()
    if not source.is_file() or source.suffix.lower() not in ('.mkv', '.mp4'):
        raise ValueError('Expected an authorized local MKV or MP4 file')
    if output.exists() or output.is_symlink():
        raise FileExistsError('Output already exists')
    if not all(re.fullmatch(r'[A-Za-z0-9_-]{1,100}', x) for x in (title, episode)) or number < 1 or language not in ('sub', 'dub'):
        raise ValueError('Invalid media identity')
    info = probe(source)
    if not set(info['format']['format_name'].split(',')) & {'matroska', 'mov', 'mp4'}:
        raise ValueError('Unsupported input container')
    tracks = info['streams']
    video = [s for s in tracks if s['codec_type'] == 'video' and not s.get('disposition', {}).get('attached_pic')]
    audio = next((s for s in tracks if s['index'] == audio_index and s['codec_type'] == 'audio'), None)
    if len(video) != 1 or video[0]['codec_name'] != 'h264' or video[0].get('pix_fmt') != 'yuv420p' or not audio or audio['codec_name'] != 'aac':
        raise ValueError('Only single H.264 yuv420p video and selected AAC audio supported in this prototype')
    if not audio_language or audio.get('tags', {}).get('language') != audio_language:
        raise ValueError('Selected audio language does not match input metadata')
    subtitle = None
    if subtitle_index is not None:
        subtitle = next((s for s in tracks if s['index'] == subtitle_index and s['codec_type'] == 'subtitle'), None)
        if not subtitle or subtitle['codec_name'] not in ('subrip', 'webvtt', 'mov_text') or not subtitle.get('tags', {}).get('language'):
            raise ValueError('Selected subtitle must be a language-tagged supported text track')
    maps = [f"0:{video[0]['index']}", f'0:{audio_index}']
    expected = packet_hash(source, maps)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.pack-', dir=output.parent) as temp:
        root = pathlib.Path(temp) / 'assets'
        root.mkdir()
        mp4 = root / 'video.mp4'
        run('ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'file', '-i', str(source),
            '-map', maps[0], '-map', maps[1], '-c', 'copy', '-map_metadata', '-1', '-metadata:s:a:0', f'language={audio_language}',
            '-movflags', '+faststart', str(mp4))
        if packet_hash(mp4, ['0:v:0', '0:a:0']) != expected:
            raise ValueError('Encoded stream hash mismatch after MP4 remux')
        playlist = root / 'index.m3u8'
        run('ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(mp4), '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy',
            '-hls_segment_type', 'fmp4', '-hls_time', '4', '-hls_playlist_type', 'vod', '-hls_fmp4_init_filename', 'init.mp4',
            '-hls_segment_filename', str(root / 'segment-%05d.m4s'), str(playlist))
        if packet_hash(playlist, ['0:v:0', '0:a:0']) != expected:
            raise ValueError('Encoded stream hash mismatch after HLS packaging')
        for path in (mp4, playlist):
            run('ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'file', '-i', str(path),
                '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-')
        captions = []
        if subtitle:
            run('ffmpeg', '-nostdin', '-v', 'error', '-protocol_whitelist', 'file', '-i', str(source), '-map', f'0:{subtitle_index}', '-c:s', 'webvtt', str(root / 'captions.vtt'))
            captions.append({'path': 'captions.vtt', 'lang': subtitle['tags']['language'], 'kind': 'subtitles'})
        manifest = {'schemaVersion': 1, 'titleId': title, 'episodeId': episode, 'number': number, 'language': language,
                    'audioLanguage': audio_language, 'height': video[0]['height'], 'videoCodec': 'h264', 'audioCodec': 'aac',
                    'renditions': [{'path': 'index.m3u8', 'streamType': 'hls'}, {'path': 'video.mp4', 'streamType': 'mp4'}],
                    'subtitles': captions, 'encodedStreamsSHA256': expected.splitlines(), 'decodeToEOF': 'PASS'}
        manifest['sha256'] = {}
        for p in sorted(root.iterdir()):
            with p.open('rb') as stream:
                manifest['sha256'][p.name] = hashlib.file_digest(stream, 'sha256').hexdigest()
        (root / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
        if output.exists() or output.is_symlink():
            raise FileExistsError('Output already exists')
        root.rename(output)
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source')
    parser.add_argument('output')
    parser.add_argument('--title', required=True)
    parser.add_argument('--episode', required=True)
    parser.add_argument('--number', type=int, required=True)
    parser.add_argument('--language', choices=('sub', 'dub'), required=True)
    parser.add_argument('--audio-index', type=int, required=True)
    parser.add_argument('--audio-language', required=True)
    parser.add_argument('--subtitle-index', type=int)
    print(json.dumps(package(**vars(parser.parse_args())), indent=2))
