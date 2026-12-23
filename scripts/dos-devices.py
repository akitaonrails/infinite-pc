#!/usr/bin/env python3
"""Add mouse and ATAPI CD-ROM drivers to a copy of an installed DOS disk."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
from zipfile import ZipFile

from media import CACHE, download


PACKAGES = "https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/"
DRIVERS = (
    ("repositories/1.3/base/ctmouse.zip",
     "a891124cd5b13e8141778fcae718f3b2667b0a49727ce92b782ab11a8c4bb63a", "BIN/CTMOUSE.EXE"),
    ("repositories/1.3/base/shsucdx.zip",
     "9e88aeafeb6ff008f3fb5f793c74197143ec0b1c48e772a631a744c51408b930", "BIN/SHCDX86.COM"),
    ("distributions/1.1/repos/util/xcdrom.zip",
     "ebfa6cc415b0e67be5ac4ea07a755f891963898fe18979f2ab436b8447d44463", "bin/XCDROM.SYS"),
)


def provision(base, output, cache):
    with base.open("rb") as disk:
        mbr = disk.read(512)
    if len(mbr) != 512 or mbr[510:] != b"\x55\xaa":
        raise ValueError("Expected an installed DOS hard drive with an MBR")
    boot, _, kind, _, start, size = struct.unpack_from("<B3sB3sII", mbr, 446)
    if boot != 0x80 or kind not in {1, 4, 6} or not start or not size or (start + size) * 512 > base.stat().st_size:
        raise ValueError("Expected an active FAT12 or FAT16 primary partition")

    with tempfile.TemporaryDirectory(prefix=".dos-drivers-", dir=output.parent) as temporary:
        folder = Path(temporary)
        image = folder / "dos.img"
        shutil.copyfile(base, image)
        partition = f"{image}@@{start * 512}"
        subprocess.run(["mmd", "-i", partition, "::DRIVERS"], check=True)
        for package, digest, member in DRIVERS:
            archive = download(Path(package).name, PACKAGES + package, digest, cache=cache)
            path = folder / Path(member).name
            with ZipFile(archive) as files, files.open(member) as source, path.open("wb") as target:
                shutil.copyfileobj(source, target)
            os.utime(path, (757382400, 757382400))
            subprocess.run(["mcopy", "-m", "-i", partition, path, "::DRIVERS/"], check=True)

        additions = {
            "CONFIG.SYS": ["LASTDRIVE=E", r"DEVICE=C:\DRIVERS\XCDROM.SYS /D:INFINITE"],
            "AUTOEXEC.BAT": [r"C:\DRIVERS\CTMOUSE.EXE", r"C:\DRIVERS\SHCDX86.COM /D:INFINITE,E"],
        }
        for filename, lines in additions.items():
            existing = subprocess.run(["mtype", "-i", partition, f"::{filename}"], capture_output=True)
            if existing.returncode and b"not found" not in existing.stderr.lower():
                raise ValueError(existing.stderr.decode(errors="replace"))
            path = folder / filename
            base_config = existing.stdout.rstrip(b"\r\n\x1a")
            path.write_bytes(b"\r\n".join([base_config, *(line.encode("ascii") for line in lines), b""]).lstrip(b"\r\n"))
            os.utime(path, (757382400, 757382400))
            subprocess.run(["mcopy", "-om", "-i", partition, path, "::"], check=True)
        os.link(image, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cache", type=Path, default=CACHE)
    args = parser.parse_args()
    provision(args.base, args.output, args.cache)


if __name__ == "__main__":
    main()
