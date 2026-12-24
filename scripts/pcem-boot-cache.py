#!/usr/bin/env python3
"""Prepare a PCem startup cache from a successful serial profile."""

import argparse
import gzip
import json
from pathlib import Path
import re
import shutil
import tempfile

from media import atomic_write, checksum

MAX_BYTES = 96 * 1024 * 1024


def prepare(media, index, trace, output):
    catalog = json.loads(index.read_text())
    report = json.loads(trace.read_text())
    profile = report["profile"]
    if report["boot"] != "pass" or profile["engine"] != "pcem" or not profile.get("usableMs"):
        raise ValueError("Use a PCem serial boot profile that reached the guest.")
    master = next(entry for entry in catalog[report["id"]] if entry["drive"] == "hda")
    image = Path(master["url"]).name
    if not re.fullmatch(r"[a-f0-9]{64}\.img", image):
        raise ValueError("Use a content-addressed PCem hard disk.")
    size = master["size"]
    ranges = sorted(profile["diskReadTrace"][image])
    spans = []
    for start, length in ranges:
        end = start + length
        if start < 0 or length <= 0 or end > size:
            raise ValueError("The trace contains a range beyond the master disk.")
        if spans and start <= spans[-1][1]:
            spans[-1][1] = max(spans[-1][1], end)
        else:
            spans.append([start, end])
    total = sum(end - start for start, end in spans)
    if not 0 < total <= MAX_BYTES or len(spans) > 1024:
        raise ValueError("The trace exceeds the PCem startup cache limits.")

    objects = media / "objects"
    with tempfile.TemporaryDirectory() as temporary:
        packed = Path(temporary) / "boot.gz"
        offset = 0
        manifest = []
        with (objects / image).open("rb") as source, packed.open("wb") as target:
            with gzip.GzipFile(filename="", fileobj=target, mode="wb", mtime=0) as compressed:
                for start, end in spans:
                    source.seek(start)
                    data = source.read(end - start)
                    if len(data) != end - start:
                        raise ValueError("The master is shorter than the startup trace.")
                    compressed.write(data)
                    manifest.append([start, end, offset])
                    offset += len(data)
        archive = f"{checksum(packed)}.pcem-boot.gz"
        with packed.open("rb") as source:
            atomic_write(objects / archive, lambda target: shutil.copyfileobj(source, target))
        descriptor = {
            "image": image, "asset": archive, "size": size, "bytes": total, "ranges": manifest,
        }
        metadata = Path(temporary) / "descriptor.json"
        metadata.write_text(json.dumps(descriptor) + "\n")
        filename = f"{checksum(metadata)}.pcem-boot.json"
        atomic_write(objects / filename, lambda target: target.write(metadata.read_bytes()))
    master["pcemBootCache"] = f"/media/objects/{filename}"
    atomic_write(output, lambda target: target.write((json.dumps(catalog, indent=2) + "\n").encode()))
    print(f"{report['id']}: {len(manifest)} cached spans and {(objects / archive).stat().st_size:,} compressed bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("media", type=Path)
    parser.add_argument("index", type=Path)
    parser.add_argument("trace", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(args.media, args.index, args.trace, args.output)
