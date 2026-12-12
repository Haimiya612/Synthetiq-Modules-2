#!/usr/bin/env python3
"""Verify a trusted staged asset lock against an explicitly selected HTTPS origin."""
import argparse
import hashlib
import http.client
import json
import pathlib
import re
import ssl
from urllib.parse import urlsplit


PATH = re.compile(r'/[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/(?:manifest\.json|index\.m3u8|video\.mp4|init\.mp4|captions\.vtt|segment-\d{5}\.m4s)')
DIGEST = re.compile(r'[a-f0-9]{64}')


def verify(origin, lock, ca=None, max_bytes=8 * 1024**3):
    url = urlsplit(origin)
    if url.scheme != 'https' or not url.hostname or url.username or url.password or url.path not in ('', '/') or url.query or url.fragment:
        raise ValueError('Expected an explicit HTTPS origin')
    if not isinstance(lock, dict) or not lock or len(lock) > 20000 or any(not PATH.fullmatch(p) or not isinstance(d, str) or not DIGEST.fullmatch(d) for p, d in lock.items()):
        raise ValueError('Invalid trusted asset lock')
    if not isinstance(max_bytes, int) or max_bytes < 1:
        raise ValueError('Invalid byte limit')
    context = ssl.create_default_context(cafile=ca)
    result = {}
    for path, expected in sorted(lock.items()):
        conn = http.client.HTTPSConnection(url.hostname, url.port or 443, context=context, timeout=30)
        try:
            conn.request('GET', path, headers={'Accept-Encoding': 'identity'})
            response = conn.getresponse()
            if response.status != 200 or response.getheader('Content-Encoding', 'identity') != 'identity':
                raise ValueError(f'Unexpected HTTP response for {path}: {response.status}')
            length = response.getheader('Content-Length')
            if length is None or not length.isdecimal() or not 0 < int(length) <= max_bytes:
                raise ValueError(f'Invalid response length for {path}')
            digest, count = hashlib.sha256(), 0
            while chunk := response.read(262144):
                count += len(chunk)
                if count > max_bytes:
                    raise ValueError('Asset exceeds byte limit')
                digest.update(chunk)
            if count != int(length) or digest.hexdigest() != expected:
                raise ValueError(f'Asset integrity mismatch for {path}')
            result[path] = count
        finally:
            conn.close()
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin')
    parser.add_argument('lock')
    parser.add_argument('--ca')
    args = parser.parse_args()
    lock = json.loads(pathlib.Path(args.lock).read_text())
    result = verify(args.origin, lock, args.ca)
    print(json.dumps({'verifiedFiles': len(result), 'verifiedBytes': sum(result.values())}, indent=2))
