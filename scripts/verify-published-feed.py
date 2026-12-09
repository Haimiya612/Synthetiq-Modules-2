"""Verify the published unsigned Player feed without modifying the checkout.

Usage: python3 scripts/verify-published-feed.py
Validates package integrity and cross-artifact consistency, not native playback.
"""
import hashlib
import io
import json
import re
import urllib.request
from zipfile import ZipFile

BASE = "https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/"
MODULE_MAX = 15 * 1024 * 1024
BUNDLE_MAX = 40 * 1024 * 1024

def require(condition, message):
    if not condition:
        raise ValueError(message)

def read(path, limit):
    require(re.fullmatch(r"[a-zA-Z0-9._/-]+", path) is not None
            and all(part not in ("", ".", "..") for part in path.split("/")),
            "Invalid repository path")
    url = BASE + path
    with urllib.request.urlopen(url, timeout=20) as response:
        require(response.geturl() == url, "Unexpected artifact redirect")
        data = response.read(limit + 1)
    require(len(data) <= limit, "Artifact exceeds limit: " + path)
    return data

def path_for(url, folder, ext):
    require(isinstance(url, str) and url.startswith(BASE + folder + "/"),
            "Unexpected artifact origin")
    path = url.removeprefix(BASE)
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

def artifact(desc, folder, limit, reader):
    path = path_for(desc["packageUrl"], folder, ".zip")
    require(desc["packagePath"] == "/Haimiya612/Synthetiq-Modules-2/main/" + path,
            "Inconsistent packagePath")
    data = reader(path, limit)
    require(hashlib.sha256(data).hexdigest() == desc["sha256"],
            "SHA-256 mismatch: " + path)
    return path, data

def verify(index, reader=read):
    require(index["schemaVersion"] == 1 and index["repositoryId"] == "synthetiq-modules-2",
            "Unexpected repository identity")
    require(index["enabled"] is True and bool(index["modules"]), "Empty/disabled feed")
    identities = [set(), set(), set()]
    packages = {}
    for entry in index["modules"]:
        for seen, key in zip(identities, ("moduleId", "moduleIdentity", "moduleIdentityNumber")):
            value = entry[key]
            require(value not in seen, "Duplicate " + key)
            seen.add(value)
        path, data = artifact(entry, "modules", MODULE_MAX, reader)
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
            png = reader(path_for(icon, "assets/module-icons", ".png"), 2 * 1024 * 1024)
            require(png.startswith(b"\x89PNG\r\n\x1a\n"), "Invalid PNG header")
        packages[path] = data
    bundle_path, data = artifact(index["bundle"], "bundles", BUNDLE_MAX, reader)
    contents = checked_zip(data, ["modules/", *packages], BUNDLE_MAX)
    require(contents.pop("modules/") == b"", "Invalid bundle directory")
    require(contents == packages, "Bundle does not match individual package bytes")
    return {"modules": len(packages), "bundle": bundle_path, "integrity": "PASS",
            "nativeImport": "NOT_TESTED", "nativePlayback": "NOT_TESTED"}

if __name__ == "__main__":
    print(json.dumps(verify(json.loads(read("repository.json", 512 * 1024))), indent=2))
