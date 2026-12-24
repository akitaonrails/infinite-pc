#!/usr/bin/env python3
"""Prepare an installed DOS disk for the Infinite PC browser LAN."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
from zipfile import ZipFile

from media import CACHE, FREEDOS_PACKAGES, download


PACKAGES = (
    ("fdnet.zip", "2264f89075903724bdef6d4549e8ceffc33ce237c7e165fd230a5ae5e6fafbb6",
     "NET/FDNET", ("NE2000.COM", "LICENSE")),
    ("mtcp.zip", "087ae50048004a8fd23f26f3e3a1bac7985107d1912e9244cf5ec0488432aedc",
     "NET/mTCP", ("dhcp.exe", "ping.exe", "ftp.exe", "ftpsrv.exe", "telnet.exe",
                  "htget.exe", "nc.exe", "COPYING.TXT", "00_mtcp.txt")),
)
STARTUP = r"""@ECHO OFF
SET MTCPCFG=C:\NET\MTCP.CFG
PATH %PATH%;C:\NET
C:\NET\NE2000.COM 0x60 0xA 0x300
IF ERRORLEVEL 1 GOTO END
C:\NET\DHCP.EXE
:END
"""


def publish_files(base, output, cache, freedos):
    with base.open("rb") as drive:
        mbr = drive.read(512)
    if (len(mbr) != 512 or mbr[510:] != b"\x55\xaa" or mbr[446] != 0x80
            or mbr[450] not in {1, 4, 6, 11, 12, 14}):
        raise ValueError("Expected a DOS image with an active FAT primary partition")
    start = struct.unpack_from("<I", mbr, 454)[0] * 512

    with tempfile.TemporaryDirectory(prefix=".dos-network-", dir=output.parent) as scratch:
        folder = Path(scratch)
        image = folder / "disk.img"
        shutil.copyfile(base, image)
        volume = f"{image}@@{start}"
        subprocess.run(["mmd", "-i", volume, "::NET"], check=True)
        files = []
        for name, digest, prefix, members in PACKAGES:
            package = download(name, f"{FREEDOS_PACKAGES}net/{name}", digest, cache=cache)
            with ZipFile(package) as archive:
                for member in members:
                    path = folder / member.upper()
                    path.write_bytes(archive.read(f"{prefix}/{member}"))
                    files.append(path)

        command = folder / "NETON.BAT"
        command.write_bytes(STARTUP.replace("\n", "\r\n").encode("ascii"))
        config = folder / "MTCP.CFG"
        config.write_bytes(b"PACKETINT 0x60\r\n")
        for path in [*files, command, config]:
            os.utime(path, (757382400, 757382400))
            subprocess.run(["mcopy", "-m", "-i", volume, path, "::NET/"], check=True)

        name = "FDAUTO.BAT" if freedos else "AUTOEXEC.BAT"
        startup = folder / name
        original = subprocess.run(["mtype", "-i", volume, f"::{name}"], check=True, capture_output=True).stdout
        line = b"CALL C:\\NET\\NETON.BAT\r\n"
        if freedos:
            anchor = b":NONET\r\n"
            if original.count(anchor) != 1:
                raise ValueError("Missing the FreeDOS network startup block")
            updated = original.replace(anchor, anchor + line)
        else:
            updated = original.rstrip(b"\r\n\x1a") + b"\r\n" + line
        startup.write_bytes(updated)
        os.utime(startup, (757382400, 757382400))
        subprocess.run(["mcopy", "-om", "-i", volume, startup, "::"], check=True)
        os.link(image, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cache", type=Path, default=CACHE)
    parser.add_argument("--freedos", action="store_true")
    args = parser.parse_args()
    publish_files(args.base, args.output, args.cache, args.freedos)


if __name__ == "__main__":
    main()
