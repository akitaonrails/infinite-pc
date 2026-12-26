#!/usr/bin/env python3
"""Draw a period box for titles that have no photo, with a Gemini image model.

Reads GEMINI_API_KEY. Each new picture is a paid request; existing files are kept.
File names start with "recreated-", which the website uses to label the picture.
"""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import io
import json
import os
from pathlib import Path
import re
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODEL = "gemini-3.1-flash-image"
COVER_SIZE = (420, 560)
STYLE = (
    "Front artwork of a boxed computer program from its own period, as a flat print-ready scan. "
    "The artwork runs to all four edges of the picture: no background, no box edges, no shadow, no perspective. "
    "If this is a real product, reproduce its original box as closely as you can. Otherwise design a believable box of its time. "
    "Write each line of lettering once, spelled exactly, and add no other words, small print, prices, ratings or badges. "
)


def draw(description):
    body = {"contents": [{"parts": [{"text": STYLE + description}]}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "3:4"}}}
    request = Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                      data=json.dumps(body).encode(),
                      headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    with urlopen(request, timeout=100) as response:
        candidate = json.load(response)["candidates"][0]
    for part in candidate.get("content", {}).get("parts", []):
        if "inlineData" in part:
            return base64.b64decode(part["inlineData"]["data"])
    raise ValueError(f"no picture ({candidate.get('finishReason')})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="The runtime's boxart directory")
    parser.add_argument("--titles", type=Path, default=ROOT / "deploy/box-art-recreated.json")
    parser.add_argument("--covers", default="covers-v2.json", help="The index of photographed covers")
    parser.add_argument("--index", default="covers-v3.json", help="The index to write")
    args = parser.parse_args()
    covers = json.loads((args.output / args.covers).read_text())
    titles = {source: text for source, text in json.loads(args.titles.read_text()).items() if source not in covers}

    def cover(item):
        source, description = item
        filename = "recreated-" + re.sub(r"[^a-z0-9]+", "-", source.lower()).strip("-") + ".webp"
        output = args.output / filename
        if not output.is_file():
            try:
                image = Image.open(io.BytesIO(draw(description))).convert("RGB")
            except (OSError, ValueError) as error:
                print(f"{source}: {error}")
                return source, None
            image.thumbnail(COVER_SIZE, Image.Resampling.LANCZOS)
            image.save(output, "WEBP", quality=82, method=6)
        return source, filename

    with ThreadPoolExecutor(8) as pool:
        recreated = dict(pool.map(cover, titles.items()))
    covers.update({source: filename for source, filename in recreated.items() if filename})
    (args.output / args.index).write_text(json.dumps(covers, indent=1) + "\n")
    print(f"{len(covers)} covers, {sum(map(bool, recreated.values()))} of them recreated.")


if __name__ == "__main__":
    main()
