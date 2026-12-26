#!/usr/bin/env python3
"""Fetch covers for the software library into a private runtime directory.

Covers come from the libretro-thumbnails DOS collection. A JSON file can map
other titles to a cover: {"SOURCE": "https://…"} or {"SOURCE": "Exact Name"}.
A photo can be trimmed and turned:
{"SOURCE": {"url": "https://…", "crop": [left, top, right, bottom], "turn": degrees}},
with the crop as fractions of the picture and the turn counterclockwise.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import io
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
REPOSITORY = "libretro-thumbnails/DOS"
RAW = f"https://raw.githubusercontent.com/{REPOSITORY}/master/"
COVER_SIZE = (420, 560)


def fetch(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; cover-fetcher/1.0)"})
    for wait in (5, 15, 30, None):
        try:
            with urlopen(request, timeout=40) as response:
                return response.read()
        except HTTPError as error:
            if error.code != 429 or wait is None:
                raise
            time.sleep(wait)


def normalize(title):
    title = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", title).lower().replace("&", " and ").replace("_", " ")
    title = re.sub(r"['’!.]", "", title)
    title = re.sub(r"^(.*), (the|a)\b", r"\2 \1", title)
    title = re.sub(r"[^a-z0-9]+", " ", title)
    return re.sub(r"^(the|a) ", "", title.strip())


def software_titles(manifests):
    listed = subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import { software } from './src/software.js'; console.log(JSON.stringify(software));"],
        cwd=ROOT, text=True)
    titles = {title["source"]: title["name"] for title in json.loads(listed)}
    for manifest in manifests:
        titles.update({title["source"]: title["name"]
                       for title in json.loads(manifest.read_text()).get("libraryTitles", [])})
    return titles


def cover_names():
    tree = json.loads(fetch(f"https://api.github.com/repos/{REPOSITORY}/git/trees/master?recursive=1"))["tree"]
    return [item["path"] for item in tree if re.fullmatch(r"Named_Boxarts/.+\.png", item["path"])]


def matching_path(name, paths):
    by_title = {}
    for path in sorted(paths, key=len, reverse=True):
        by_title[normalize(Path(path).stem)] = path
    return by_title.get(normalize(name))


def download_cover(path):
    content = fetch(RAW + quote(path))
    if content[:4] != b"\x89PNG" and len(content) < 300:
        # The collection links duplicate titles to one image.
        content = fetch(RAW + quote(f"Named_Boxarts/{content.decode().strip()}"))
    return content


def save_cover(content, output, crop=(0, 0, 1, 1), turn=0):
    image = Image.open(io.BytesIO(content)).convert("RGB")
    left, top, right, bottom = crop
    image = image.crop((round(left * image.width), round(top * image.height), round(right * image.width), round(bottom * image.height)))
    image = image.rotate(turn, expand=True)
    image.thumbnail(COVER_SIZE, Image.Resampling.LANCZOS)
    image.save(output, "WEBP", quality=82, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="The runtime's boxart directory")
    parser.add_argument("--manifest", type=Path, action="append", default=[ROOT / "deploy/game-media.json"])
    parser.add_argument("--overrides", type=Path, default=ROOT / "deploy/box-art.json")
    parser.add_argument("--index", default="covers-v2.json")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    overrides = json.loads(args.overrides.read_text())
    titles = software_titles(args.manifest)
    paths = cover_names()

    def cover(item):
        source, name = item
        wanted = overrides.get(source, name)
        if wanted is None:
            return source, None
        photo = wanted if isinstance(wanted, dict) else {}
        wanted = photo.get("url", wanted)
        filename = re.sub(r"[^a-z0-9]+", "-", source.lower()).strip("-") + ".webp"
        output = args.output / filename
        if output.is_file():
            return source, filename
        try:
            if wanted.startswith("https://"):
                content = fetch(wanted)
            else:
                path = matching_path(wanted, paths)
                if not path:
                    return source, None
                content = download_cover(path)
        except URLError as error:
            print(f"{source}: {error}")
            return source, None
        save_cover(content, output, photo.get("crop", (0, 0, 1, 1)), photo.get("turn", 0))
        return source, filename

    with ThreadPoolExecutor(4) as pool:
        covers = dict(pool.map(cover, sorted(titles.items())))
    found = {source: filename for source, filename in covers.items() if filename}
    (args.output / args.index).write_text(json.dumps(found, indent=1) + "\n")
    print(f"{len(found)} of {len(titles)} titles have a cover. Without one:")
    for source, filename in covers.items():
        if not filename:
            print(f"  {source}: {titles[source]}")


if __name__ == "__main__":
    main()
