#!/usr/bin/env python3
"""Publish only an intentional, tested Git commit to the desktop update channel."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from macos.release import make_manifest, read_manifest

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commit", default="HEAD", help="Tested Git commit (default HEAD)")
    parser.add_argument("--sequence", required=True, type=int, help="Monotonically increasing desktop release number")
    parser.add_argument("--output", default=ROOT / "macos/channel.json", type=Path)
    args = parser.parse_args()
    commit = subprocess.check_output(["git", "rev-parse", args.commit+"^{commit}"], cwd=ROOT, text=True).strip()
    manifest = make_manifest(args.sequence, commit, lambda name: subprocess.check_output(["git", "show", commit+":"+name], cwd=ROOT))
    if args.output.exists() and args.sequence <= read_manifest(args.output)["sequence"]:
        parser.error("Release sequence must increase")
    args.output.write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
    print(f"Prepared desktop release {manifest['version']}, sequence {args.sequence}, at {commit[:12]}")

if __name__ == "__main__":
    main()
