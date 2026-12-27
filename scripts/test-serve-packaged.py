#!/usr/bin/env python3
"""Exercise the verified origin over loopback HTTP and trusted local TLS."""
import argparse
import concurrent.futures
import hashlib
import http.client
import importlib.util
import json
import pathlib
import shutil
import ssl
import tempfile
import threading

from qa_playback import check_routes, failures, run

HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location('delivery', HERE / 'serve-packaged.py')
delivery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(delivery)


def check(root, decoder="ffmpeg"):
    registrations = [('/fixture/sub', root / 'sub'), ('/fixture/dub', root / 'dub')]
    playback = {}
    with tempfile.TemporaryDirectory() as temp:
        temp = pathlib.Path(temp)
        cert, key = temp / 'cert.pem', temp / 'key.pem'
        run('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost',
            '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', str(key), '-out', str(cert))
        context = ssl.create_default_context(cafile=str(cert))
        with delivery.make_server(registrations, cert=str(cert), key=str(key)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            def request(path, method='GET', headers=None):
                conn = http.client.HTTPSConnection('127.0.0.1', server.server_port, context=context, timeout=10)
                try:
                    conn.request(method, path, headers=headers or {})
                    r = conn.getresponse()
                    return r.status, dict(r.getheaders()), r.read()
                finally:
                    conn.close()
            try:
                base = f'https://127.0.0.1:{server.server_port}'
                run('node', str(HERE / 'test-delivery-route.mjs'), str(server.server_port), str(cert))
                for lang in ('sub', 'dub'):
                    prefix = '/fixture/' + lang + '/'
                    status, headers, body = request(prefix + 'manifest.json')
                    assert status == 200 and headers['Content-Type'] == 'application/json'
                    manifest = json.loads(body)
                    assert manifest['language'] == lang
                    for path, digest in manifest['sha256'].items():
                        status, _, data = request(prefix + path)
                        assert status == 200 and hashlib.sha256(data).hexdigest() == digest
                    media = root / lang / 'video.mp4'
                    status, headers, body = request(prefix + 'video.mp4', 'HEAD')
                    assert status == 200 and int(headers['Content-Length']) == media.stat().st_size and not body
                    for value, expected in [('bytes=0-63', media.read_bytes()[:64]), ('bytes=-64', media.read_bytes()[-64:]), ('bytes=64-', media.read_bytes()[64:])]:
                        status, headers, data = request(prefix + 'video.mp4', headers={'Range': value})
                        assert status == 206 and data == expected and headers['Accept-Ranges'] == 'bytes'
                    for value in ('bytes=9-3', 'bytes=999999999999-', 'bytes=0-1,4-5', 'bytes=-0'):
                        status, headers, data = request(prefix + 'video.mp4', headers={'Range': value})
                        assert status == 416 and not data and headers['Content-Range'] == f'bytes */{media.stat().st_size}'
                    routes = {asset: base + prefix + asset for asset in ('video.mp4', 'index.m3u8')}
                    playback[lang] = check_routes(media, routes, decoder, ('-tls_verify', '1', '-ca_file', str(cert)))
                for path in ('/fixture/unknown/video.mp4', '/fixture/sub/../dub/video.mp4', '/fixture/sub/%2e%2e/dub/video.mp4', '/fixture/sub/video.mp4?x=1', '/fixture/sub/'):
                    assert request(path)[0] == 404
                assert request('/fixture/dub/captions.vtt')[0] == 404
                assert request('/fixture/sub/captions.vtt')[1]['Content-Type'] == 'text/vtt'
                with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
                    assert all(s == 206 for s in pool.map(lambda _: request('/fixture/sub/video.mp4', headers={'Range': 'bytes=0-63'})[0], range(8)))
                bad = temp / 'bad'
                shutil.copytree(root / 'sub', bad)
                (bad / 'captions.vtt').write_text('tampered')
                try:
                    delivery.register([('/bad', bad)])
                except ValueError:
                    pass
                else:
                    raise AssertionError('Modified package accepted')
                shutil.rmtree(bad)
                shutil.copytree(root / 'sub', bad)
                playlist = bad / 'index.m3u8'
                playlist.write_text(playlist.read_text().replace('segment-00000.m4s', 'https://other.invalid/file.m4s'))
                m = json.loads((bad / 'manifest.json').read_text())
                m['sha256']['index.m3u8'] = hashlib.sha256(playlist.read_bytes()).hexdigest()
                (bad / 'manifest.json').write_text(json.dumps(m))
                try:
                    delivery.register([('/bad', bad)])
                except ValueError:
                    pass
                else:
                    raise AssertionError('External playlist reference accepted')
                with delivery.make_server([('/bad', root / 'sub')]) as isolated:
                    assert '/bad/manifest.json' in isolated.routes
            finally:
                server.shutdown()
                thread.join()
    failed = failures(playback)
    print(json.dumps({'scope': 'original prepared assets over certificate-verified loopback HTTPS',
                      'decoder': run(decoder, '-version').splitlines()[0], 'decodedPlayback': playback, 'failures': failed,
                      'manifestAndAllAssetHashes': 'PASS (both languages)', 'rangeAndHead': 'PASS',
                      'captionsAndMissingRoutes': 'PASS', 'concurrentRanges': 'PASS (8)',
                      'v4RouteOverTLS': 'PASS (both languages)', 'corruptionAndExternalPlaylistRejected': 'PASS'}, indent=2))
    return int(bool(failed))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixture_root', type=pathlib.Path)
    parser.add_argument('--decoder-dir', type=pathlib.Path)
    args = parser.parse_args()
    decoder = str(args.decoder_dir.resolve() / 'ffmpeg') if args.decoder_dir else 'ffmpeg'
    raise SystemExit(check(args.fixture_root, decoder))
