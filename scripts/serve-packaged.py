#!/usr/bin/env python3
"""Read-only loopback origin for explicitly registered, immutable media packages."""
import argparse
import hashlib
import http.server
import json
import os
import pathlib
import re
import ssl


MIME = {'manifest.json': 'application/json', 'index.m3u8': 'application/vnd.apple.mpegurl',
        'video.mp4': 'video/mp4', 'init.mp4': 'video/mp4', 'captions.vtt': 'text/vtt'}
SEGMENT = re.compile(r'segment-\d{5}\.m4s')
PREFIX = re.compile(r'/[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*')
DIGEST = re.compile(r'[a-f0-9]{64}')


def identity(st):
    return (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns)


def register(registrations):
    """Verify all bytes and playlist references before accepting requests."""
    routes = {}
    for prefix, directory in registrations:
        if not PREFIX.fullmatch(prefix):
            raise ValueError('Invalid asset prefix')
        root = pathlib.Path(directory).resolve(strict=True)
        manifest = root / 'manifest.json'
        if manifest.is_symlink() or not manifest.is_file() or manifest.stat().st_size > 65536:
            raise ValueError('Invalid manifest')
        data = json.loads(manifest.read_text())
        files = data.get('sha256')
        if data.get('schemaVersion') != 1 or data.get('decodeToEOF') != 'PASS' or not isinstance(files, dict):
            raise ValueError('Invalid package declaration')
        required = {'index.m3u8', 'video.mp4', 'init.mp4'}
        segments = {name for name in files if SEGMENT.fullmatch(name)}
        if not required <= files.keys() or not segments or len(files) > 10000:
            raise ValueError('Incomplete package')
        verified_files = {}
        for name, digest in files.items():
            if name == 'manifest.json' or not (name in MIME or SEGMENT.fullmatch(name)) or not isinstance(digest, str) or not DIGEST.fullmatch(digest):
                raise ValueError('Invalid package file declaration')
            path = root / name
            if path.is_symlink() or not path.is_file():
                raise ValueError('Missing or unsafe package file')
            with path.open('rb') as stream:
                before = identity(os.fstat(stream.fileno()))
                actual = hashlib.file_digest(stream, 'sha256').hexdigest()
                if actual != digest or before != identity(os.fstat(stream.fileno())) or before != identity(path.stat()):
                    raise ValueError('Package integrity check failed')
                verified_files[name] = before
        playlist = root / 'index.m3u8'
        if playlist.stat().st_size > 1048576:
            raise ValueError('Playlist too large')
        lines = playlist.read_text().splitlines()
        allowed_tag = re.compile(r'#EXT-X-(?:VERSION:\d+|TARGETDURATION:\d+|MEDIA-SEQUENCE:\d+|PLAYLIST-TYPE:VOD|MAP:URI="init\.mp4"|ENDLIST|INDEPENDENT-SEGMENTS)|#EXTINF:\d+(?:\.\d+)?,')
        if not lines or lines[0] != '#EXTM3U' or lines[-1] != '#EXT-X-ENDLIST' or lines.count('#EXT-X-MAP:URI="init.mp4"') != 1:
            raise ValueError('Unsupported playlist structure')
        referenced = [line for line in lines[1:] if line and not line.startswith('#')]
        if set(referenced) != segments or len(referenced) != len(segments) or any(line.startswith('#') and not allowed_tag.fullmatch(line) for line in lines[1:]):
            raise ValueError('Unexpected playlist resource or tag')
        for name in (*files, 'manifest.json'):
            path = root / name
            route = prefix + '/' + name
            if route in routes:
                raise ValueError('Duplicate asset route')
            snapshot = identity(path.stat())
            if name in verified_files and snapshot != verified_files[name]:
                raise ValueError('Package changed during registration')
            routes[route] = (path, snapshot, MIME.get(name, 'video/iso.segment'))
    if not routes:
        raise ValueError('No approved assets registered')
    return routes


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'PackagedMedia/1'
    sys_version = ''

    def setup(self):
        self.request.settimeout(15)
        super().setup()

    def log_message(self, *_):
        pass

    def empty(self, status, extra=()):
        self.send_response(status)
        for name, value in extra:
            self.send_header(name, value)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self.respond(False)

    def do_HEAD(self):
        self.respond(True)

    def respond(self, head):
        entry = self.server.routes.get(self.path)
        if entry is None:
            self.empty(404)
            return
        path, verified, mime = entry
        try:
            stream = path.open('rb')
        except OSError:
            self.empty(503)
            return
        with stream:
            if identity(os.fstat(stream.fileno())) != verified:
                self.empty(503)
                return
            size = verified[2]
            start, end, status = 0, size - 1, 200
            ranges = self.headers.get_all('Range', [])
            if ranges and not head:
                value = re.fullmatch(r'bytes=(\d{0,20})-(\d{0,20})', ranges[0]) if len(ranges) == 1 else None
                if value and (value[1] or value[2]) and size:
                    if value[1]:
                        start = int(value[1])
                        end = min(int(value[2]), size - 1) if value[2] else size - 1
                    else:
                        start = max(0, size - int(value[2]))
                    if 0 <= start <= end < size:
                        status = 206
                if status != 206:
                    self.empty(416, [('Content-Range', f'bytes */{size}'), ('Accept-Ranges', 'bytes')])
                    return
            self.send_response(status)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(end - start + 1))
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if status == 206:
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.end_headers()
            if head:
                return
            stream.seek(start)
            remaining = end - start + 1
            try:
                while remaining:
                    chunk = stream.read(min(remaining, 262144))
                    if not chunk:
                        self.close_connection = True
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError, TimeoutError):
                self.close_connection = True


def make_server(registrations, port=0, cert=None, key=None):
    routes = register(registrations)
    if bool(cert) != bool(key):
        raise ValueError('Certificate and key must be provided together')
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.routes = routes
    if cert:
        try:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.minimum_version = ssl.TLSVersion.TLSv1_2
            context.load_cert_chain(cert, key)
            server.socket = context.wrap_socket(server.socket, server_side=True)
        except Exception:
            server.server_close()
            raise
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset', nargs=2, action='append', required=True, metavar=('PREFIX', 'DIRECTORY'))
    parser.add_argument('--port', type=int, default=8080)
    parser.add_argument('--cert')
    parser.add_argument('--key')
    args = parser.parse_args()
    with make_server(args.asset, args.port, args.cert, args.key) as server:
        print(f'Listening on loopback port {server.server_port}', flush=True)
        server.serve_forever()
