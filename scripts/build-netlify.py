#!/usr/bin/env python3
"""Build the Netlify frontend with local demo assets or a remote release."""

import json
import shutil
import subprocess

from media import CACHE, ROOT, atomic_write, prepare_firmware
from media import defaults as open_media


def main():
    config = subprocess.check_output(["sh", ROOT / "scripts/configure-assets.sh"])
    assets = json.loads(config)
    output = ROOT / "dist"
    subprocess.run(["npm", "run", "build", "--", "--mode", "netlify"], cwd=ROOT, check=True)
    shutil.copytree(ROOT / "public/assets", output / "assets", dirs_exist_ok=True)
    (output / "site-config.json").write_bytes(config)

    rules = []
    runtime_base = assets["runtimeBaseUrl"]
    if runtime_base:
        # Keep the PCem iframe on the site origin while disk requests go directly to the CDN.
        rules.append(f"/runtime/* {runtime_base}runtime/:splat 200")
    else:
        prepare_firmware(output / "runtime", CACHE)

    if not assets["mediaBaseUrl"]:
        media = output / "media"
        index = open_media(media, None, CACHE, include_blank=False)
        atomic_write(media / "index.json", lambda handle: handle.write(json.dumps(index, indent=2).encode()))

    (output / "404.html").write_text("<!doctype html><title>File not found</title><h1>File not found</h1>\n")
    rules.extend(["/media/* /404.html 404", "/runtime/* /404.html 404", "/assets/* /404.html 404",
                  "/* /index.html 200"])
    (output / "_redirects").write_text("\n".join(rules) + "\n")


if __name__ == "__main__":
    main()
