#!/usr/bin/env python3
"""Populate a freshly formatted MS-DOS 3.30 IDE disk with the setup utilities."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile


def populate(base, disks, output):
    with base.open("rb") as source:
        mbr = source.read(512)
    if len(mbr) != 512 or mbr[510:] != b"\x55\xaa":
        raise ValueError("Expected a bootable DOS 3.30 master with an MBR.")
    flags, _, kind, _, start, size = struct.unpack_from("<B3sB3sII", mbr, 446)
    if flags != 0x80 or kind not in {0x01, 0x04} or not 0 < size < 65536:
        raise ValueError("Expected an active FAT12 or small FAT16 primary partition.")
    if start < 1 or (start + size) * 512 > base.stat().st_size:
        raise ValueError("The DOS partition extends outside the disk.")

    with tempfile.TemporaryDirectory(prefix=".dos330-", dir=output.parent) as directory:
        work = Path(directory)
        image = work / "master.img"
        shutil.copyfile(base, image)
        partition = f"{image}@@{start * 512}"
        subprocess.run(["mmd", "-i", partition, "::DOS"], check=True)
        for index, disk in enumerate(disks):
            files = work / f"disk-{index}"
            files.mkdir()
            # Extract only top-level setup files. IO.SYS, MSDOS.SYS and
            # COMMAND.COM already occupy their required locations on C:.
            subprocess.run(["mcopy", "-i", str(disk), "::*", str(files)], check=True)
            for path in sorted(files.iterdir()):
                if not path.is_file() or path.name.upper() in {
                    "IO.SYS", "MSDOS.SYS", "COMMAND.COM", "AUTOEXEC.BAT", "CONFIG.SYS",
                }:
                    continue
                subprocess.run(["mcopy", "-o", "-i", partition, str(path), "::DOS/"], check=True)
        startup = work / "AUTOEXEC.BAT"
        startup.write_bytes(b"ECHO OFF\r\nPATH C:\\DOS\r\nPROMPT $P$G\r\n")
        subprocess.run(["mcopy", "-i", partition, str(startup), "::"], check=True)
        os.link(image, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("disks", nargs=2, type=Path)
    args = parser.parse_args()
    populate(args.base, args.disks, args.output)


if __name__ == "__main__":
    main()
