"""Reproduce the additive unsigned community feed, module ZIPs and bundle."""
import argparse
import io
import json
import re
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
parser.add_argument('--experimental', action='store_true')
args = parser.parse_args()
REF = 'experimental' if args.experimental else 'main'
PREFIX = 'experimental/' if args.experimental else ''
BASE = f'https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/{REF}/'
CATALOG = 'experimental-player-feed.json' if args.experimental else 'player-feed.json'
CFG = json.loads((ROOT / 'catalog' / CATALOG).read_text())
MODULE_MAX = 15 * 1024 * 1024
BUNDLE_MAX = 40 * 1024 * 1024
STAMP = CFG['publishedAtMs']
CHECK = args.check
assert type(STAMP) is int and STAMP > 0
assert type(CFG['bundleVersion']) is int and CFG['bundleVersion'] > 0

def zip_bytes(entries, compression=ZIP_DEFLATED):
    stream = io.BytesIO()
    with ZipFile(stream, 'w') as archive:
        for name, data in entries:
            archive.writestr(ZipInfo(name), data, compress_type=compression)
    data = stream.getvalue()
    with ZipFile(io.BytesIO(data)) as archive:
        assert archive.testzip() is None
    return data

def emit(rel, data, immutable=False):
    path = ROOT / rel
    current = path.read_bytes() if path.exists() else None
    if current == data:
        return
    if CHECK or (immutable and current is not None):
        raise SystemExit(f'Artifact differs: {rel}. Bump versions to publish changes.')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)

def describe(path, data):
    url = BASE + path
    return dict(minAppVersion=CFG['minAppVersion'], packageUrl=url,
                packagePath=urlparse(url).path, sha256=sha256(data).hexdigest(), signature='')

modules, bundle_entries = [], [('modules/', b'')]
used_ids, used_identities, used_numbers = set(), set(), set()
if args.experimental:
    production = json.loads((ROOT / 'repository.json').read_text())
    for existing in production['modules']:
        used_ids.add(existing['moduleId'])
        used_identities.add(existing['moduleIdentity'])
        used_numbers.add(existing['moduleIdentityNumber'])
for entry in CFG['sources']:
    folder = entry['folder']
    assert re.fullmatch(r'[a-z0-9][a-z0-9-]*', folder)
    source = ROOT / 'sources' / folder
    assert source.resolve().parent == ROOT / 'sources'
    files = [(f, (source / f).read_bytes()) for f in ('module.json', 'index.js')]
    manifest = json.loads(files[0][1])
    module_id = manifest['id']
    version = manifest['moduleVersion']
    number = manifest['moduleIdentityNumber']
    identity = manifest['moduleIdentity']
    assert re.fullmatch(r'[a-z0-9][a-z0-9-]*', module_id) and re.fullmatch(r'\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?', version)
    assert type(number) is int and number > 0 and identity
    assert module_id not in used_ids and identity not in used_identities and number not in used_numbers
    used_ids.add(module_id)
    used_identities.add(identity)
    used_numbers.add(number)
    assert manifest['contractVersion'] == 3 and manifest['config']['runtime'] == {'entry':'index.js','mode':'local'}
    assert manifest['contentType'] == 'video'
    if args.experimental:
        assert manifest['releaseTrack'] == 'nightly'
        assert entry['maturity'] in {'ALPHA', 'BETA', 'EXPERIMENTAL', 'STABLE'}
    presentation = manifest['presentation']
    icon = presentation.get('iconUrl')
    if icon:
        prefix = BASE + 'assets/module-icons/'
        assert icon.startswith(prefix)
        icon_name = icon.removeprefix(prefix)
        assert re.fullmatch(r'[a-zA-Z0-9._-]+\.png', icon_name)
        assert (ROOT / 'assets/module-icons' / icon_name).read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
        assert manifest['config']['presentation']['iconUrl'] == icon
    path = f'modules/{folder}-{version}.zip'
    method = entry.get('zipCompression', 'deflated')
    assert method in ('deflated', 'stored') and (args.experimental or method == 'deflated')
    package = zip_bytes(files, ZIP_STORED if method == 'stored' else ZIP_DEFLATED)
    assert len(package) <= MODULE_MAX
    emit(PREFIX + path, package, immutable=True)
    bundle_entries.append((path, package))
    modules.append(dict(moduleId=module_id, name=manifest['name'], moduleFamilyId=manifest['moduleFamilyId'],
                        moduleIdentity=identity, moduleIdentityNumber=number, contentType=manifest['contentType'],
                        version=version, **describe(PREFIX + path, package), publishedAtMs=STAMP,
                        presentation=presentation, changelog=entry['changelog']))
assert modules, 'Cannot publish an empty community feed'
label = 'Synthetiq-Modules-2' + ('-Experimental' if args.experimental else '')
bundle_path = f"{PREFIX}bundles/{label}-Bundle-{CFG['bundleVersion']}.zip"
bundle_method = CFG.get('bundleCompression', 'deflated')
assert bundle_method in ('deflated', 'stored') and (args.experimental or bundle_method == 'deflated')
bundle = zip_bytes(bundle_entries, ZIP_STORED if bundle_method == 'stored' else ZIP_DEFLATED)
assert len(bundle) <= BUNDLE_MAX
emit(bundle_path, bundle, immutable=True)
index = dict(schemaVersion=1,
             repositoryId='synthetiq-modules-2-experimental' if args.experimental else 'synthetiq-modules-2',
             name='Synthetiq Modules 2 Experimental' if args.experimental else 'Synthetiq Modules 2',
             enabled=True, publishedAtMs=STAMP, bundle=dict(version=CFG['bundleVersion'], **describe(bundle_path,bundle)), modules=modules)
encoded=(json.dumps(index,indent=2)+'\n').encode()
assert len(encoded) < 512 * 1024
emit(PREFIX + 'repository.json', encoded)
print(f"{REF} feed OK: bundle {CFG['bundleVersion']}, {len(modules)} module(s)")
