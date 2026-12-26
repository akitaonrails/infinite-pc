#!/usr/bin/env python3
"""Turn rendered exploded views into the site's pictures and label positions: publish.py RENDER_DIR"""

import json
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
renders = Path(sys.argv[1])
pictures = ROOT / "public/assets/inside"
pictures.mkdir(parents=True, exist_ok=True)
places = {}
for exhibit in json.loads((ROOT / "src/catalog.json").read_text()):
    name = exhibit["id"]
    places[name] = json.loads((renders / f"{name}.json").read_text())
    with Image.open(renders / f"{name}.png") as render:
        for width, quality in ((1200, 80), (2400, 82)):
            size = (width, round(width * render.height / render.width))
            render.convert("RGB").resize(size, Image.Resampling.LANCZOS).save(pictures / f"{name}-{width}.webp", quality=quality, method=6)
rows = ",\n".join(f"    {json.dumps(name)}: {json.dumps(spots)}" for name, spots in places.items())
(ROOT / "src/machine-parts.json").write_text(f"{{\n{rows}\n}}\n")
