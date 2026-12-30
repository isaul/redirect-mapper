"""Desktop supervisor. Uses the same browser origin as the original local app."""
import fcntl
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import urllib.request
import uuid

try:
    from . import release
except ImportError:  # running as a bundled script
    import release

APP = "Redirect Mapper"
PORT = 8765
APP_URL = f"http://127.0.0.1:{PORT}/"
SUPPORT = Path.home() / "Library" / "Application Support" / APP
RESOURCES = Path(__file__).resolve().parent

def dialog(message):
    """Native error dialog, with text passed as an argument rather than as script code."""
    subprocess.run(["/usr/bin/osascript", "-e",
                    'on run argv\n display alert "Redirect Mapper" message (item 1 of argv) as warning\n end run',
                    message], check=False)

def health(port=PORT):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), release.NoRedirect())
    try:
        with opener.open(f"http://127.0.0.1:{port}/api/health", timeout=0.6) as response:
            obj = json.loads(response.read(4096))
        return obj if isinstance(obj, dict) and obj.get("app") == "redirect-mapper" and obj.get("ok") is True else None
    except (OSError, ValueError):
        return None

def port_available(port=PORT):
    try:
        with socket.socket() as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind(("127.0.0.1", port))
        return True
    except OSError:
        return False

def open_window():
    # Reuse Chrome's usual profile; do not create a separate browser-data directory.
    for base in (Path("/Applications"), Path.home() / "Applications"):
        chrome = base / "Google Chrome.app/Contents/MacOS/Google Chrome"
        if chrome.is_file() and os.access(chrome, os.X_OK):
            try:
                subprocess.Popen([str(chrome), "--app=" + APP_URL], stdin=subprocess.DEVNULL,
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
                return
            except OSError:
                pass
    subprocess.run(["/usr/bin/open", APP_URL], check=True)

def active_release(support):
    try:
        info = release.read_manifest(support / "active.json")
        directory = support / "releases" / release.name_for(info)
        return (info, directory) if release.verified(directory, info) else None
    except (OSError, ValueError):
        return None

def remember(support, manifest):
    tmp = support / (".active-" + uuid.uuid4().hex)
    try:
        tmp.write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
        tmp.replace(support / "active.json")
    finally:
        if tmp.exists():
            tmp.unlink()

def start_server(directory, port=PORT):
    """Only stop a child we started; never terminate an unrelated listener."""
    instance = uuid.uuid4().hex
    env = dict(os.environ, REDIRECT_MAPPER_PORT=str(port), REDIRECT_MAPPER_DESKTOP_INSTANCE=instance)
    try:
        child = subprocess.Popen([sys.executable, str(directory / "mapper.py"), "--no-browser"],
                                 cwd=directory, env=env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    except OSError:
        return False
    for _ in range(60):
        if child.poll() is not None:
            return False
        info = health(port)
        if info and info.get("instance") == instance and info.get("desktop") is True:
            return child
        time.sleep(.10)
    if child.poll() is None:
        child.terminate()
        try:
            child.wait(timeout=3)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()
    return False

def choose_releases(support, resources, get_channel=release.get_channel, download=release.download_release):
    """Return candidate update first, then the known working/bundled fallback."""
    bundled = release.read_manifest(resources / "bundle" / "manifest.json")
    current = active_release(support)
    releases = support / "releases"

    # Always keep verified bundled code as a usable fallback. An installed copy can
    # write its generated HTML without modifying the signed/readonly app bundle.
    base = release.install_release(releases, bundled, lambda n: (resources / "bundle" / n).read_bytes())
    fallback = (bundled, base)
    if current and current[0]["sequence"] >= bundled["sequence"]:
        fallback = current
    try:
        available = get_channel()
        if available["sequence"] > fallback[0]["sequence"]:
            installed = download(releases, available)
            return [(available, installed), fallback, (bundled, base)]
    except (OSError, ValueError):
        # Offline, unsupported channel, invalid checksum or an incomplete update:
        # use the verified local copy; do not modify its active pointer.
        pass
    return [fallback, (bundled, base)]

def launch(support=SUPPORT, resources=RESOURCES):
    support.mkdir(parents=True, exist_ok=True, mode=0o700)
    # A second click while startup is in progress cannot race the update.
    with (support / "launch.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        running = health()
        if running:
            if not running.get("desktop"):
                dialog("Redirect Mapper is already running outside the desktop app. Close that server before reopening this app for updates.")
            open_window()
            return
        if not port_available():
            raise RuntimeError("Port 8765 is already in use. Close the earlier Redirect Mapper instance or other service; no process was stopped.")
        visited = set()
        for manifest, directory in choose_releases(support, resources):
            if directory in visited:
                continue
            visited.add(directory)
            process = start_server(directory)
            if process:
                remember(support, manifest)
                open_window()
                return
            if not port_available():
                raise RuntimeError("Another process took port 8765 during startup. Close it and reopen the app.")
        raise RuntimeError("Redirect Mapper could not start a verified local version. Reinstall the application or contact its maintainer.")

if __name__ == "__main__":
    try:
        launch()
    except Exception as e:
        sys.exit(str(e)[:500])
