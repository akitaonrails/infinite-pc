#!/usr/bin/env python3
"""Enable the bundled ATAPI CD-ROM driver in a copy of a Warp 3 FAT disk."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile


def prepare(source, output):
    with source.open("rb") as disk:
        mbr = disk.read(512)
    if len(mbr) != 512 or mbr[510:] != b"\x55\xaa":
        raise ValueError("Expected a bootable Warp 3 disk with an MBR")
    active, _, filesystem, _, start, size = struct.unpack_from("<B3sB3sII", mbr, 446)
    if active != 0x80 or filesystem not in {4, 6, 14} or not start or not size or (start + size) * 512 > source.stat().st_size:
        raise ValueError("Expected an active FAT16 Warp 3 system partition")
    with tempfile.TemporaryDirectory(prefix=".warp3-cd-", dir=output.parent) as work:
        image = Path(work) / "warp3.img"
        shutil.copyfile(source, image)
        volume = f"{image}@@{start * 512}"
        subprocess.run(["mdir", "-i", volume, "::OS2/BOOT/IBMIDECD.FLT"], check=True, stdout=subprocess.DEVNULL)
        config = subprocess.check_output(["mtype", "-i", volume, "::CONFIG.SYS"])
        lines = config.splitlines(keepends=True)
        if not any(line.strip().upper() == b"BASEDEV=IBMIDECD.FLT" for line in lines):
            index = next((i for i, line in enumerate(lines) if line.lstrip().upper().startswith(b"BASEDEV=IBM1S506.ADD")), None)
            if index is None:
                raise ValueError("CONFIG.SYS does not load the IBM IDE adapter")
            lines.insert(index + 1, b"BASEDEV=IBMIDECD.FLT\r\n")
            path = Path(work) / "CONFIG.SYS"
            path.write_bytes(b"".join(lines))
            subprocess.run(["mcopy", "-o", "-i", volume, path, "::"], check=True)
        os.link(image, output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(args.source, args.output)
