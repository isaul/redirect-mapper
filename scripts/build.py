#!/usr/bin/env python3
"""Build a dependency-free standalone HTML artifact from editable frontend sources."""
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src"
OUTPUT = ROOT / "RedirectMapper.html"
MODULES = ("core.js", "validation.js", "exports.js", "app.js")


def build(output=OUTPUT):
    template = (SOURCE / "index.html").read_text(encoding="utf-8")
    css = (SOURCE / "styles.css").read_text(encoding="utf-8")
    js = '"use strict";\n' + "\n".join((SOURCE / name).read_text(encoding="utf-8") for name in MODULES)
    for marker in ("<!-- INLINE_STYLES -->", "<!-- INLINE_APP -->"):
        if template.count(marker) != 1:
            raise ValueError(f"Expected exactly one build marker: {marker}")
    if "</script" in js.lower() or "</style" in css.lower():
        raise ValueError("Source contains an unsafe inline HTML closing tag")
    html = template.replace("<!-- INLINE_STYLES -->", "<style>\n" + css + "</style>")
    html = html.replace("<!-- INLINE_APP -->", "<script>\n" + js + "\n</script>")
    output = Path(output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding="utf-8")
    print(f"Built {output.name} ({len(html.encode('utf-8')):,} bytes)")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    build(parser.parse_args().output)
