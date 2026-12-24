#!/usr/bin/env python3
"""Prepare clean FAT16 startup blocks for the archived Windows 98 SE disks."""

import argparse
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

from media import atomic_write


V86_BLOCK = 256
SECTOR = 512
CHUNK = 2 * 1024 * 1024
READ_CHUNK = 256 * 1024


def partition_region(disk):
    mbr = disk.read(SECTOR)
    partitions = [entry for offset in range(446, 510, 16)
                  if (entry := mbr[offset:offset + 16])[4]]
    if mbr[510:512] != b"\x55\xaa" or len(partitions) != 1:
        raise ValueError("Expected one primary Windows 98 partition.")
    partition = partitions[0]
    if partition[0] != 128 or partition[4] not in {6, 14}:
        raise ValueError("Expected an active FAT16 partition.")
    start, count = struct.unpack_from("<II", partition, 8)
    if not start or not count or (start + count) * SECTOR > disk.seek(0, 2):
        raise ValueError("The FAT16 partition is outside the disk image.")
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
    args = parser.parse_args()
    catalog = json.loads(args.index.read_text())
    for entry in catalog["win98se"]:
        if entry["drive"] != "hda":
            continue
        blocks = clean_blocks(args.media / Path(entry["url"]).relative_to("/media"))
        if blocks:
            entry["startupDiskBlocks"] = blocks
        if entry["size"] % READ_CHUNK == 0:
            entry["readChunkSize"] = READ_CHUNK
        print(f'{entry["name"]}: {len(blocks)} repaired blocks')
    atomic_write(args.output, lambda output: output.write(json.dumps(catalog, indent=2).encode()))


if __name__ == "__main__":
    main()
