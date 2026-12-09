"""Verify the published unsigned Player feed without modifying the checkout.

Usage: python3 scripts/verify-published-feed.py
Validates package integrity and cross-artifact consistency, not native playback.
"""
import argparse
import functools
import hashlib
import io
import json
import re
import urllib.request
from urllib.parse import urlparse
from zipfile import ZipFile

BASE = "https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/"
EXPERIMENTAL_BASE = "https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/experimental/"
MODULE_MAX = 15 * 1024 * 1024
BUNDLE_MAX = 40 * 1024 * 1024

def require(condition, message):
    if not condition:
        raise ValueError(message)

def read(path, limit, base=BASE):
    require(re.fullmatch(r"[a-zA-Z0-9._/-]+", path) is not None
            and all(part not in ("", ".", "..") for part in path.split("/")),
            "Invalid repository path")
    url = base + path
    with urllib.request.urlopen(url, timeout=20) as response:
        require(response.geturl() == url, "Unexpected artifact redirect")
        data = response.read(limit + 1)
    require(len(data) <= limit, "Artifact exceeds limit: " + path)
    return data

def path_for(url, folder, ext, base):
    require(isinstance(url, str) and url.startswith(base + folder + "/"),
            "Unexpected artifact origin")
    path = url.removeprefix(base)
    require(re.fullmatch(re.escape(folder) + r"/[a-zA-Z0-9._-]+" + re.escape(ext), path)
            is not None, "Unexpected artifact path")
    return path

def checked_zip(data, expected, limit):
    z = ZipFile(io.BytesIO(data))
    try:
        names = z.namelist()
        require(len(names) == len(set(names)) and set(names) == set(expected),
                "Unexpected or duplicate ZIP entries")
        require(sum(i.file_size for i in z.infolist()) <= limit,
                "Excessive ZIP expansion")
        require(z.testzip() is None, "ZIP CRC mismatch")
        return {name: z.read(name) for name in names}
    finally:
        z.close()

def artifact(desc, folder, limit, reader, base):
    path = path_for(desc["packageUrl"], folder, ".zip", base)
    require(desc["packagePath"] == urlparse(base).path + path,
            "Inconsistent packagePath")
    data = reader(path, limit)
    require(hashlib.sha256(data).hexdigest() == desc["sha256"],
            "SHA-256 mismatch: " + path)
    return path, data

def verify(index, reader=None, experimental=False):
    base = EXPERIMENTAL_BASE if experimental else BASE
    prefix = "experimental/" if experimental else ""
    repo_id = "synthetiq-modules-2-experimental" if experimental else "synthetiq-modules-2"
    if reader is None:
        reader = functools.partial(read, base=base)
    require(index["schemaVersion"] == 1 and index["repositoryId"] == repo_id,
            "Unexpected repository identity")
    require(index["enabled"] is True and bool(index["modules"]), "Empty/disabled feed")
    identities = [set(), set(), set()]
    packages = {}
    for entry in index["modules"]:
        for seen, key in zip(identities, ("moduleId", "moduleIdentity", "moduleIdentityNumber")):
            value = entry[key]
            require(value not in seen, "Duplicate " + key)
            seen.add(value)
        path, data = artifact(entry, prefix + "modules", MODULE_MAX, reader, base)
        path = path.removeprefix(prefix)
        require(path not in packages, "Duplicate package")
        parts = checked_zip(data, ("module.json", "index.js"), MODULE_MAX)
        manifest = json.loads(parts["module.json"])
        for manifest_key, index_key in (("id", "moduleId"), ("name", "name"),
                                       ("moduleVersion", "version"), ("moduleFamilyId", "moduleFamilyId"),
                                       ("moduleIdentity", "moduleIdentity"),
                                       ("moduleIdentityNumber", "moduleIdentityNumber"),
                                       ("contentType", "contentType")):
            require(manifest[manifest_key] == entry[index_key], "Manifest mismatch: " + index_key)
        require(manifest["contractVersion"] == 3 and
                manifest["config"]["runtime"] == {"entry": "index.js", "mode": "local"},
                "Unexpected runtime contract")
        require(bool(parts["index.js"].strip()), "Empty runtime")
        require(manifest["presentation"] == entry["presentation"], "Presentation mismatch")
        icon = entry["presentation"].get("iconUrl")
        if icon:
            require(manifest["config"]["presentation"]["iconUrl"] == icon, "Icon mismatch")
            png = reader(path_for(icon, "assets/module-icons", ".png", base), 2 * 1024 * 1024)
            require(png.startswith(b"\x89PNG\r\n\x1a\n"), "Invalid PNG header")
        packages[path] = data
    bundle_path, data = artifact(index["bundle"], prefix + "bundles", BUNDLE_MAX, reader, base)
    contents = checked_zip(data, ["modules/", *packages], BUNDLE_MAX)
    require(contents.pop("modules/") == b"", "Invalid bundle directory")
    require(contents == packages, "Bundle does not match individual package bytes")
    return {"modules": len(packages), "bundle": bundle_path, "integrity": "PASS",
            "nativeImport": "NOT_TESTED", "nativePlayback": "NOT_TESTED"}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--experimental", action="store_true")
    args = parser.parse_args()
    base = EXPERIMENTAL_BASE if args.experimental else BASE
    path = "experimental/repository.json" if args.experimental else "repository.json"
    index = json.loads(read(path, 512 * 1024, base))
    print(json.dumps(verify(index, experimental=args.experimental), indent=2))
