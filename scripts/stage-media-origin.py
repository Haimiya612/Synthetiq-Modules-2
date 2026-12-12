#!/usr/bin/env python3
"""Stage approved immutable media for a dedicated Nginx HTTPS origin."""
import argparse
import hashlib
import importlib.util
import ipaddress
import json
import pathlib
import re
import shutil
import tempfile

spec = importlib.util.spec_from_file_location('delivery', pathlib.Path(__file__).with_name('serve-packaged.py'))
delivery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(delivery)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def safe_path(path):
    value = str(pathlib.Path(path).absolute())
    if not re.fullmatch(r'/[A-Za-z0-9_./-]+', value):
        raise ValueError('Unsafe Nginx configuration path')
    return value


def stage(registrations, output, host, cert, key, port=443, bind='127.0.0.1'):
    output = pathlib.Path(output).absolute()
    root = safe_path(output / 'public')
    cert, key = safe_path(cert), safe_path(key)
    bind = str(ipaddress.IPv4Address(bind))
    if not re.fullmatch(r'[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?', host) or '..' in host or not 1 <= port <= 65535:
        raise ValueError('Invalid HTTPS origin configuration')
    if output.exists() or output.is_symlink():
        raise FileExistsError('Deployment already exists')
    routes = delivery.register(registrations)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.stage-', dir=output.parent) as temp:
        work = pathlib.Path(temp) / 'deployment'
        public = work / 'public'
        public.mkdir(parents=True)
        for route, (source, snapshot, _) in routes.items():
            target = public / route[1:]
            target.parent.mkdir(parents=True, exist_ok=True)
            if delivery.identity(source.stat()) != snapshot:
                raise ValueError('Source changed during staging')
            shutil.copyfile(source, target)
            if delivery.identity(source.stat()) != snapshot:
                raise ValueError('Source changed during staging')
            target.chmod(0o644)
        copied = [(prefix, public / prefix[1:]) for prefix, _ in registrations]
        delivery.register(copied)
        lock = {route: digest(public / route[1:]) for route in sorted(routes)}
        (work / 'asset-lock.json').write_text(json.dumps(lock, indent=2) + '\n')
        # Only the copied approved files exist under this root; exact locations
        # disallow directory listing, arbitrary files, query arguments and writes.
        config = [f'server {{\n    listen {bind}:{port} ssl;\n    server_name {host};',
                  f'    ssl_certificate {cert};\n    ssl_certificate_key {key};',
                  '    ssl_protocols TLSv1.2 TLSv1.3;\n    server_tokens off;',
                  f'    root {root};\n    autoindex off;\n    disable_symlinks on;',
                  '    if ($request_uri ~ "[%?]") { return 404; }',
                  '    if ($request_uri ~ "(/\\.\\.?/|//)") { return 404; }',
                  '    if ($request_method !~ ^(GET|HEAD)$) { return 405; }',
                  '    max_ranges 1;\n    send_timeout 15s;\n    keepalive_timeout 15s;',
                  '    add_header X-Content-Type-Options nosniff always;',
                  '    add_header Cache-Control "no-cache" always;',
                  '    types { application/json json; application/vnd.apple.mpegurl m3u8; video/mp4 mp4; video/iso.segment m4s; text/vtt vtt; }',
                  '    default_type application/octet-stream;']
        for route in sorted(routes):
            config.append(f'    location = {route} {{ try_files $uri =404; }}')
        config.append('    location / { return 404; }\n}')
        (work / 'nginx-server.conf').write_text('\n'.join(config) + '\n')
        if output.exists() or output.is_symlink():
            raise FileExistsError('Deployment already exists')
        work.rename(output)
    return lock


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset', nargs=2, action='append', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--host', required=True)
    parser.add_argument('--cert', required=True)
    parser.add_argument('--key', required=True)
    parser.add_argument('--port', type=int, default=443)
    parser.add_argument('--bind', default='127.0.0.1')
    args = parser.parse_args()
    print(json.dumps(stage(args.asset, args.output, args.host, args.cert, args.key, args.port, args.bind), indent=2))
