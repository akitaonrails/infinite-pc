#!/usr/bin/env python3
"""Prepare verified FAT startup blocks for the archived Windows disks."""

import argparse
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--media", type=Path, required=True)
    parser.add_argument("--index", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--exhibit", action="append", choices=("win95", "win98se", "winme"),
                        help="Windows exhibit to check (repeatable, defaults to win98se)")
    parser.add_argument("--desktop-state", type=Path, help="Gzip snapshot captured from this catalog's default disk")
    parser.add_argument("--disk-sha256", help="Default disk hash reported when capturing the snapshot")
    args = parser.parse_args()
    catalog = json.loads(args.index.read_text())
    exhibits = args.exhibit or ["win98se"]
    disks = [entry for exhibit in exhibits for entry in catalog[exhibit] if entry["drive"] == "hda"]
    if args.desktop_state:
        if exhibits != ["win98se"]:
            parser.error("Desktop snapshot import currently supports Windows 98 SE.")
        master = disks[0]
        if master["sha256"] != args.disk_sha256 or not master.get("startupDiskBlocks"):
            parser.error("The snapshot must match the default disk in a clean catalog.")
        filename = f"{checksum(args.desktop_state)}.state.gz"
        with args.desktop_state.open("rb") as source:
            if source.read(2) != b"\x1f\x8b":
                parser.error("The desktop state must be gzip compressed.")
            source.seek(0)
            atomic_write(args.media / "objects" / filename, lambda output: shutil.copyfileobj(source, output))
        master["startupState"] = f"/media/objects/{filename}"
    else:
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
