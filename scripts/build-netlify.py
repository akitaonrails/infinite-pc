#!/usr/bin/env python3
"""Build the Netlify frontend with local demo assets or a remote release."""

import json
import os
import re
import shutil
import subprocess

from media import CACHE, ROOT, atomic_write, prepare_firmware
from media import defaults as open_media


def add_google_analytics(page, measurement_id):
    snippet = f'''<script async crossorigin="anonymous" src="https://www.googletagmanager.com/gtag/js?id={measurement_id}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag() {{ window.dataLayer.push(arguments); }}
gtag('js', new Date());
gtag('config', '{measurement_id}');
</script>
'''
    page.write_text(page.read_text(encoding="utf-8").replace("</head>", snippet + "</head>", 1), encoding="utf-8")


def main():
    measurement_id = os.environ.get("GOOGLE_ANALYTICS_ID", "").strip()
    if measurement_id and not re.fullmatch(r"G-[A-Z0-9]+", measurement_id):
        raise SystemExit("GOOGLE_ANALYTICS_ID must be a GA4 measurement ID beginning with G-.")

    config = subprocess.check_output(["sh", ROOT / "scripts/configure-assets.sh"])
    assets = json.loads(config)
    output = ROOT / "dist"
    subprocess.run(["npm", "run", "build", "--", "--mode", "netlify"], cwd=ROOT, check=True)
    if measurement_id:
        for page in output.rglob("*.html"):
            add_google_analytics(page, measurement_id)
    shutil.copytree(ROOT / "public/assets", output / "assets", dirs_exist_ok=True)
    (output / "licenses").mkdir(exist_ok=True)
    shutil.copyfile(ROOT / "node_modules/v86/LICENSE", output / "licenses/v86.txt")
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

    # Links shared before a release year was corrected.
    rules.extend(["/1991/os2-13 /1990/os2-13 301", "/1992/geos /1993/geos 301", "/1994/chicago-58s /1993/chicago-58s 301"])
    (output / "_redirects").write_text("\n".join(rules) + "\n")


if __name__ == "__main__":
    main()
