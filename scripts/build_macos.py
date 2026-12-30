#!/usr/bin/env python3
"""Create the one-time desktop installer; on macOS, optionally build a native app ZIP."""
import argparse
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile
import zlib

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from macos.release import RUNTIME_FILES, read_manifest, verified

def png_chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind+data)&0xffffffff)

def icon_png(size):
    """Original compact teal icon, with a directional white redirect arrow."""
    def distance(x, y, a, b):
        vx, vy = b[0]-a[0], b[1]-a[1]
        t = max(0, min(1, ((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy)))
        return math.hypot(x-a[0]-t*vx, y-a[1]-t*vy)
    segs = [((.25,.66),(.39,.66)),((.39,.66),(.56,.35)),((.56,.35),(.75,.35)),((.65,.24),(.76,.35)),((.65,.46),(.76,.35))]
    raw = bytearray()
    for j in range(size):
        raw.append(0)
        for i in range(size):
            x,y=(i+.5)/size,(j+.5)/size
            cx,cy=max(.23,min(.77,x)),max(.23,min(.77,y))
            edge=math.hypot(x-cx,y-cy)-.17
            alpha=int(255*max(0,min(1,.5-edge*size)))
            if alpha and min(distance(x,y,a,b) for a,b in segs)<.038:
                rgba=(245,255,252,alpha)
            else:
                rgba=(16,int(104+32*(1-y)),int(116+22*(1-y)),alpha)
            raw.extend(rgba)
    return b"\x89PNG\r\n\x1a\n"+png_chunk(b"IHDR",struct.pack(">IIBBBBB",size,size,8,6,0,0,0))+png_chunk(b"IDAT",zlib.compress(bytes(raw),9))+png_chunk(b"IEND",b"")

def write_icon(path):
    parts=[]
    for kind,size in ((b"ic07",128),(b"ic08",256)):
        data=icon_png(size)
        parts.append(kind+struct.pack(">I",len(data)+8)+data)
    body=b"".join(parts)
    path.write_bytes(b"icns"+struct.pack(">I",len(body)+8)+body)

def package_payload(folder, manifest_path):
    manifest = read_manifest(manifest_path)
    if not verified(ROOT, manifest):
        raise ValueError("Source files do not match the published desktop manifest; use the published source revision")
    payload=folder/"payload"
    resources=payload/"resources"
    bundle=resources/"bundle"
    for name in RUNTIME_FILES:
        dst=bundle/name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT/name,dst)
    (bundle/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    for name in ("desktop.py","release.py","launcher.sh"):
        shutil.copyfile(ROOT/"macos"/name,resources/name)
    (resources/"launcher.sh").chmod(0o755)
    shutil.copyfile(ROOT/"macos/launch.applescript",payload/"launch.applescript")
    shutil.copyfile(ROOT/"macos/build_app.sh",payload/"build_app.sh")
    (payload/"build_app.sh").chmod(0o755)
    (resources/"build-number").write_text(str(manifest["sequence"])+"\n",encoding="utf-8")
    write_icon(resources/"AppIcon.icns")
    shutil.copyfile(ROOT/"macos/install.command",folder/"Install Redirect Mapper.command")
    (folder/"Install Redirect Mapper.command").chmod(0o755)
    shutil.copyfile(ROOT/"macos/INSTALL.txt",folder/"Read Me.txt")
    shutil.copyfile(ROOT/"LICENSE",folder/"LICENSE.txt")
    return payload

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest",type=Path,default=ROOT/"macos/channel.json")
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--native",action="store_true",help="Build a native application bundle on macOS")
    args=parser.parse_args()
    output=args.output.resolve()
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        folder=Path(t)/"Redirect Mapper Installer"
        payload=package_payload(folder,args.manifest)
        if args.native:
            if sys.platform!="darwin": raise ValueError("Native app creation requires macOS")
            app=Path(t)/"Redirect Mapper.app"
            subprocess.run(["/bin/bash",str(payload/"build_app.sh"),str(payload),str(app)],check=True)
            subprocess.run(["/usr/bin/ditto","-c","-k","--keepParent",str(app),str(output)],check=True)
        else:
            with zipfile.ZipFile(output,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
                for p in sorted(folder.rglob("*")):
                    if p.is_file(): z.write(p,p.relative_to(folder.parent))
    print(f"Created {output.name} ({output.stat().st_size:,} bytes)")

if __name__=="__main__":
    main()
