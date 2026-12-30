"""Strict, credential-free release channel for the desktop launcher."""
import hashlib
import json
import re
import shutil
import tempfile
import urllib.error
import urllib.request
import uuid
from pathlib import Path

REPOSITORY = "isaul/redirect-mapper"
RAW = "https://raw.githubusercontent.com/" + REPOSITORY
CHANNEL = RAW + "/main/macos/channel.json"
RUNTIME_FILES = (
    "VERSION", "mapper.py", "scripts/build.py",
    "src/index.html", "src/styles.css", "src/core.js",
    "src/validation.js", "src/exports.js", "src/app.js",
)
MAX_FILE = 2_000_000

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "Unexpected redirect", headers, fp)

def fetch_bytes(url, limit=MAX_FILE, timeout=5):
    # Only the fixed public repo is contacted; no credentials or project information.
    if not url.startswith(RAW + "/"):
        raise ValueError("Untrusted update URL")
    opener = urllib.request.build_opener(NoRedirect())
    request = urllib.request.Request(url, headers={"User-Agent": "RedirectMapper-Desktop/1", "Accept": "*/*"})
    with opener.open(request, timeout=timeout) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Update response exceeds size limit")
    return data

def validate_manifest(obj):
    if not isinstance(obj, dict) or set(obj) != {"schema", "sequence", "version", "commit", "files"}:
        raise ValueError("Invalid release manifest")
    if type(obj["schema"]) is not int or obj["schema"] != 1:
        raise ValueError("Unsupported release format; reinstall the desktop launcher")
    if type(obj["sequence"]) is not int or not 1 <= obj["sequence"] <= 999999:
        raise ValueError("Invalid release sequence")
    if not isinstance(obj["version"], str) or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+(?:-dev)?", obj["version"]):
        raise ValueError("Invalid release version")
    if not isinstance(obj["commit"], str) or not re.fullmatch(r"[0-9a-f]{40}", obj["commit"]):
        raise ValueError("Invalid release commit")
    files = obj["files"]
    if not isinstance(files, dict) or set(files) != set(RUNTIME_FILES):
        raise ValueError("Unexpected runtime file list")
    if any(not isinstance(v, str) or not re.fullmatch(r"[0-9a-f]{64}", v) for v in files.values()):
        raise ValueError("Invalid file checksum")
    return obj

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read_manifest(path):
    return validate_manifest(json.loads(Path(path).read_text(encoding="utf-8")))

def make_manifest(sequence, commit, read_file):
    data = {name: read_file(name) for name in RUNTIME_FILES}
    version = data["VERSION"].decode("utf-8").strip()
    return validate_manifest({"schema": 1, "sequence": sequence, "version": version,
                              "commit": commit, "files": {n: digest(b) for n, b in data.items()}})

def name_for(manifest):
    return str(manifest["sequence"]) + "-" + manifest["commit"]

def verified(root, manifest):
    root = Path(root)
    try:
        manifest = validate_manifest(manifest)
        return all((root / n).is_file() and not (root / n).is_symlink()
                   and digest((root / n).read_bytes()) == manifest["files"][n] for n in RUNTIME_FILES)
    except (OSError, ValueError, TypeError):
        return False

def install_release(releases, manifest, read_file):
    """Validate all bytes in a private staging folder before making the release usable."""
    manifest = validate_manifest(manifest)
    releases = Path(releases)
    releases.mkdir(parents=True, exist_ok=True)
    dest = releases / name_for(manifest)
    if dest.is_symlink():
        raise ValueError("Release directory must not be a symbolic link")
    if dest.is_dir() and verified(dest, manifest):
        return dest
    tmp = Path(tempfile.mkdtemp(prefix=".stage-", dir=releases))
    try:
        for name in RUNTIME_FILES:
            data = read_file(name)
            if len(data) > MAX_FILE or digest(data) != manifest["files"][name]:
                raise ValueError("Update checksum mismatch")
            path = tmp / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        if (tmp / "VERSION").read_text(encoding="utf-8").strip() != manifest["version"]:
            raise ValueError("Release version mismatch")
        (tmp / "manifest.json").write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
        if dest.exists():
            # Preserve a damaged install for diagnosis; do not overwrite it in place.
            dest.rename(releases / (".invalid-" + uuid.uuid4().hex))
        tmp.rename(dest)
        return dest
    finally:
        if tmp.exists():
            shutil.rmtree(tmp)

def download_release(releases, manifest):
    manifest = validate_manifest(manifest)
    return install_release(releases, manifest, lambda name: fetch_bytes(RAW + "/" + manifest["commit"] + "/" + name))

def get_channel():
    return validate_manifest(json.loads(fetch_bytes(CHANNEL, limit=64_000)))
