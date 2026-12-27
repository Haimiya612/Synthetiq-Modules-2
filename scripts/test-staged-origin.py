#!/usr/bin/env python3
"""Exercise Nginx delivery of original fixture packages over verified TLS."""
import argparse
import hashlib
import http.client
import importlib.util
import json
import pathlib
import shutil
import socket
import ssl
import subprocess
import tempfile
import time

from qa_playback import check_routes, failures, run
HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location('staging', HERE / 'stage-media-origin.py')
staging = importlib.util.module_from_spec(spec)
spec.loader.exec_module(staging)
spec = importlib.util.spec_from_file_location('verifier', HERE / 'verify-media-origin.py')
verifier = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verifier)


def check(fixtures, decoder="ffmpeg"):
    assets = [('/fixture/' + lang, fixtures / lang) for lang in ('sub', 'dub')]
    playback = {}
    with tempfile.TemporaryDirectory(prefix='origin-qa-') as tmp:
        tmp = pathlib.Path(tmp)
        tmp.chmod(0o755)
        cert, key = tmp / 'cert.pem', tmp / 'key.pem'
        run('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost',
            '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', str(key), '-out', str(cert))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        dest = tmp / 'release'
        lock = staging.stage(assets, dest, 'localhost', cert, key, port)
        assert len(lock) == 13
        assert json.loads((dest / 'asset-lock.json').read_text()) == lock
        for path, digest in lock.items():
            assert staging.digest(dest / 'public' / path[1:]) == digest
        config = tmp / 'nginx.conf'
        nginx_args = ['nginx', '-c', str(config), '-p', str(tmp), '-e', str(tmp / 'error.log')]
        temporary_paths = '\n'.join(f'  {name}_temp_path {tmp}/{name};'
                                    for name in ('client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'))
        config.write_text(f'pid {tmp}/nginx.pid;\nerror_log {tmp}/error.log;\n'
                          'events { worker_connections 128; }\nhttp {\n  access_log off;\n'
                          f'{temporary_paths}\n  include {dest}/nginx-server.conf;\n}}\n')
        run(*nginx_args, '-t')
        context = ssl.create_default_context(cafile=str(cert))
        def request(path, method='GET', headers=None):
            conn = http.client.HTTPSConnection('127.0.0.1', port, context=context, timeout=10)
            try:
                conn.request(method, path, headers=headers or {})
                r = conn.getresponse()
                return r.status, dict(r.getheaders()), r.read()
            finally:
                conn.close()
        process = subprocess.Popen([*nginx_args, '-g', 'daemon off;'], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            for _ in range(50):
                try:
                    assert request('/fixture/sub/manifest.json')[0] == 200
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError('Nginx did not start')
            origin = f'https://127.0.0.1:{port}'
            assert len(verifier.verify(origin, lock, str(cert))) == len(lock)
            altered = dict(lock)
            altered['/fixture/sub/manifest.json'] = '0' * 64
            try:
                verifier.verify(origin, altered, str(cert))
            except ValueError as exc:
                assert 'integrity mismatch' in str(exc)
            else:
                raise AssertionError('Modified trusted lock accepted')
            for path, digest in lock.items():
                status, _, data = request(path)
                assert status == 200 and hashlib.sha256(data).hexdigest() == digest
            for lang in ('sub', 'dub'):
                prefix = '/fixture/' + lang + '/'
                data = (dest / 'public' / prefix[1:] / 'video.mp4').read_bytes()
                status, headers, body = request(prefix + 'video.mp4', 'HEAD')
                assert status == 200 and int(headers['Content-Length']) == len(data) and not body
                for value, expected in [('bytes=0-63', data[:64]), ('bytes=-64', data[-64:]), ('bytes=64-', data[64:])]:
                    status, headers, body = request(prefix + 'video.mp4', headers={'Range': value})
                    assert status == 206 and body == expected
                assert request(prefix + 'video.mp4', headers={'Range': 'bytes=999999999999-'})[0] == 416
                routes = {asset: origin + prefix + asset for asset in ('video.mp4', 'index.m3u8')}
                playback[lang] = check_routes(fixtures / lang / 'video.mp4', routes, decoder,
                                              ('-tls_verify', '1', '-ca_file', str(cert)))
            for path in ('/asset-lock.json', '/fixture/sub/', '/fixture/sub/../dub/video.mp4', '/fixture/sub/%2e%2e/dub/video.mp4', '/fixture/sub/video.mp4?x=1', '/fixture/unknown/video.mp4'):
                assert request(path)[0] == 404, path
            assert request('/fixture/sub/video.mp4', 'POST')[0] == 405
            assert request('/fixture/sub/index.m3u8')[1]['Content-Type'] == 'application/vnd.apple.mpegurl'
            assert request('/fixture/sub/captions.vtt')[1]['Content-Type'] == 'text/vtt'
            assert request('/fixture/dub/captions.vtt')[0] == 404
            run('node', str(HERE / 'test-delivery-route.mjs'), str(port), str(cert))
        finally:
            process.terminate()
            process.communicate(timeout=10)
        bad = tmp / 'bad'
        shutil.copytree(fixtures / 'sub', bad)
        (bad / 'captions.vtt').write_text('tampered')
        for source, output, error in [(bad, tmp / 'rejected', ValueError), (fixtures / 'sub', dest, FileExistsError)]:
            try:
                staging.stage([('/fixture/sub', source)], output, 'localhost', cert, key, port)
            except error:
                pass
            else:
                raise AssertionError('Expected staging rejection')
        assert not (tmp / 'rejected').exists()
    failed = failures(playback)
    print(json.dumps({'scope': 'original fixture over trusted local Nginx TLS', 'assetHashes': len(lock),
                      'decoder': run(decoder, '-version').splitlines()[0], 'decodedPlayback': playback, 'failures': failed,
                      'nginxConfig': 'PASS', 'remoteLockVerifier': 'PASS (13 assets and altered-lock rejection)',
                      'rangeHead': 'PASS', 'routeAndMethodRejection': 'PASS', 'v4Route': 'PASS (both languages)',
                      'corruptAndExistingOutputRejected': 'PASS'}, indent=2))
    return int(bool(failed))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixture_root', type=pathlib.Path)
    parser.add_argument('--decoder-dir', type=pathlib.Path)
    args = parser.parse_args()
    decoder = str(args.decoder_dir.resolve() / 'ffmpeg') if args.decoder_dir else 'ffmpeg'
    raise SystemExit(check(args.fixture_root, decoder))
