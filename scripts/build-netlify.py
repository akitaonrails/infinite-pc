#!/usr/bin/env python3
"""Build a Netlify site from a reviewed asset release or the open demo."""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess

from media import CACHE, ROOT, atomic_write
from media import defaults as open_media


def release_base():
    value = os.environ.get("INFINITE_PC_ASSET_BASE_URL", "").strip()
    if not value:
        return ""
    if not re.fullmatch(r"https://[a-zA-Z0-9.-]+(?::[0-9]+)?(?:/[a-zA-Z0-9_-]+)*/*", value):
        raise ValueError("INFINITE_PC_ASSET_BASE_URL must be an HTTPS release base URL")
    return value.rstrip("/") + "/"


def demo(output):
    media = output / "media"
    runtime = output / "runtime"
    index = open_media(media, runtime, CACHE, include_blank=False)
    atomic_write(media / "index.json", lambda handle: handle.write(json.dumps(index, indent=2).encode()))


def main():
    base = release_base()
    output = ROOT / "dist"
    subprocess.run(["npm", "run", "build", "--", "--mode", "netlify"], cwd=ROOT, check=True,
                   env={**os.environ, "VITE_MEDIA_BASE_URL": base})
    shutil.copytree(ROOT / "public/assets", output / "assets", dirs_exist_ok=True)
    rules = []
    if base:
        # Proxy the PCem iframe and its firmware on the site's origin. Disk reads
        # go straight to the release origin so binary ranges bypass Netlify.
        rules.append(f"/runtime/* {base}runtime/:splat 200")
    else:
        demo(output)
    (output / "404.html").write_text("<!doctype html><title>File not found</title><h1>File not found</h1>\n")
    rules.extend(["/media/* /404.html 404", "/runtime/* /404.html 404", "/assets/* /404.html 404",
                  "/* /index.html 200"])
    (output / "_redirects").write_text("\n".join(rules) + "\n")


if __name__ == "__main__":
    main()
