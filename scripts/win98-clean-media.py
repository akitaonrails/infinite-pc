#!/usr/bin/env python3
"""Prepare verified FAT startup blocks for the archived Windows disks."""

import argparse
import gzip
import json
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory

from media import atomic_write, checksum


V86_BLOCK = 256
SECTOR = 512
CHUNK = 2 * 1024 * 1024
READ_CHUNK = 256 * 1024
MAX_BOOT_CACHE = 48 * 1024 * 1024


def partition_region(disk):
    mbr = disk.read(SECTOR)
    partitions = [entry for offset in range(446, 510, 16)
                  if (entry := mbr[offset:offset + 16])[4]]
    if mbr[510:512] != b"\x55\xaa" or len(partitions) != 1:
        raise ValueError("Expected one primary Windows partition.")
    partition = partitions[0]
    if partition[0] != 128 or partition[4] not in {4, 6, 11, 12, 14}:
        raise ValueError("Expected an active FAT16 or FAT32 partition.")
    start, count = struct.unpack_from("<II", partition, 8)
    if not start or not count or (start + count) * SECTOR > disk.seek(0, 2):
        raise ValueError("The FAT partition is outside the disk image.")
    return start * SECTOR, count * SECTOR


def clean_blocks(source):
    with source.open("rb") as disk, TemporaryDirectory(prefix="infinitepc-win98-fat-") as temp:
        start, length = partition_region(disk)
        working = Path(temp) / "volume.img"
        disk.seek(start)
        with working.open("wb") as volume:
            for offset in range(0, length, CHUNK):
                volume.write(disk.read(min(CHUNK, length - offset)))

        result = subprocess.run(["fsck.fat", "-a", working], check=False)
        if result.returncode not in {0, 1}:
            result.check_returncode()
        subprocess.run(["fsck.fat", "-n", working], check=True)

        blocks = []
        disk.seek(start)
        with working.open("rb") as repaired:
            for offset in range(0, length, CHUNK):
                current = repaired.read(CHUNK)
                original = disk.read(len(current))
                if current == original:
                    continue
                for index in range(0, len(current), V86_BLOCK):
                    block = current[index:index + V86_BLOCK]
                    if block != original[index:index + V86_BLOCK]:
                        blocks.append([(start + offset + index) // V86_BLOCK, block.hex()])
        if len(blocks) > 16:
            raise ValueError("The disk needs more than a small metadata repair. Review it before publishing.")
        return blocks


def stage_boot_cache(media, master, trace):
    if trace["sha256"] != master["sha256"]:
        raise ValueError("The trace must match the default disk.")
    ranges = trace["ranges"]
    if trace.get("includesSignIn"):
        if not trace.get("ready") or not master.get("startupState"):
            raise ValueError("Sign-in reads require a verified trace and a startup snapshot.")
        ranges = [*ranges, *master.get("bootCache", {}).get("ranges", [])]
    spans = []
    remaining = MAX_BOOT_CACHE
    for start, length in ranges:
        if start < 0 or length <= 0 or start % V86_BLOCK or length % V86_BLOCK or start + length > master["size"]:
            raise ValueError("The trace contains an invalid disk range.")
        length = min(remaining, length)
        if not length:
            break
        spans.append((start, length))
        remaining -= length
    if not spans:
        raise ValueError("The trace contains no startup reads.")

    merged = []
    for start, length in sorted(spans):
        end = start + length
        if merged and start <= merged[-1][0] + merged[-1][1]:
            previous_start, previous_length = merged[-1]
            merged[-1] = (previous_start, max(previous_start + previous_length, end) - previous_start)
        else:
            merged.append((start, length))
    source = media / Path(master["url"]).relative_to("/media")
    with TemporaryDirectory(prefix="infinitepc-v86-boot-") as temp:
        packed = Path(temp) / "boot.gz"
        with source.open("rb") as disk, packed.open("wb") as output:
            with gzip.GzipFile(filename="", fileobj=output, mode="wb", mtime=0) as compressed:
                for start, length in merged:
                    disk.seek(start)
                    data = disk.read(length)
                    if len(data) != length:
                        raise ValueError("The disk image is shorter than the trace.")
                    compressed.write(data)
        filename = f"{checksum(packed)}.boot.gz"
        with packed.open("rb") as prepared:
            atomic_write(media / "objects" / filename, lambda output: shutil.copyfileobj(prepared, output))
    master["bootCache"] = {"url": f"/media/objects/{filename}", "ranges": merged}
    if trace.get("includesSignIn"):
        master["bootCache"]["includesSignIn"] = True
    print(f'{master["name"]}: {len(merged)} startup ranges')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--media", type=Path, required=True)
    parser.add_argument("--index", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--exhibit", action="append", help="Windows exhibit to prepare (defaults to win98se)")
    parser.add_argument("--desktop-state", type=Path, help="Gzip snapshot captured from this catalog's default disk")
    parser.add_argument("--boot-trace", type=Path, help="JSON startup read trace from this catalog's default disk")
    parser.add_argument("--disk-sha256", help="Default disk hash reported when capturing the snapshot")
    args = parser.parse_args()
    catalog = json.loads(args.index.read_text())
    exhibits = args.exhibit or ["win98se"]
    disks = [entry for exhibit in exhibits for entry in catalog[exhibit] if entry["drive"] == "hda"]
    if args.boot_trace:
        if args.desktop_state or len(exhibits) != 1:
            parser.error("Import a trace for one exhibit at a time.")
        trace = json.loads(args.boot_trace.read_text())
        disk = next((entry for entry in disks if entry["sha256"] == trace["sha256"]), None)
        if disk is None:
            parser.error("The trace must match an installed disk for this exhibit.")
        stage_boot_cache(args.media, disk, trace)
    elif args.desktop_state:
        if len(exhibits) != 1:
            parser.error("Import a desktop snapshot for one exhibit at a time.")
        master = disks[0]
        if master["sha256"] != args.disk_sha256:
            parser.error("The snapshot must match this exhibit's default disk.")
        filename = f"{checksum(args.desktop_state)}.state.gz"
        with args.desktop_state.open("rb") as source:
            if source.read(2) != b"\x1f\x8b":
                parser.error("The desktop state must be gzip compressed.")
            source.seek(0)
            atomic_write(args.media / "objects" / filename, lambda output: shutil.copyfileobj(source, output))
        master["startupState"] = f"/media/objects/{filename}"
    else:
        if any(exhibit not in {"win95", "win98se", "winme"} for exhibit in exhibits):
            parser.error("Startup block repair supports Windows 95, 98 SE, and ME FAT masters.")
        for entry in disks:
            blocks = clean_blocks(args.media / Path(entry["url"]).relative_to("/media"))
            if blocks:
                entry["startupDiskBlocks"] = blocks
            if entry["size"] % READ_CHUNK == 0:
                entry["readChunkSize"] = READ_CHUNK
            print(f'{entry["name"]}: {len(blocks)} repaired blocks')
    atomic_write(args.output, lambda output: output.write(json.dumps(catalog, indent=2).encode()))


if __name__ == "__main__":
    main()
