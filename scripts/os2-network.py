#!/usr/bin/env python3
"""Bind the Warp 4 TCP/IP stack to the Realtek RTL8029 PCI adapter."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
from zipfile import ZipFile

from media import CACHE, download


DRIVER = "https://ftp.zx.net.nz/pub/drivers/Realtek/RTL8029/other/0001-os2-8029%28200%29.zip"
SHA256 = "00484186fbd93225bc5b5ae0b683299bb0399c4f7d55e5921912ab02fd4f5a3a"
PROTOCOL = """[PROT_MAN]
  DriverName = PROTMAN$

[IBMLXCFG]
  TCPIP_nif = TCPIP.NIF
  RTL8029_nif = RTL8029.NIF

[TCPIP_nif]
  DriverName = TCPIP$
  Bindings = RTL8029_nif

[RTL8029_nif]
  DriverName = PCIND$
"""
STARTUP = r"""@ECHO OFF
C:\MPTN\BIN\IFCONFIG.EXE lo 127.0.0.1 up
START /MIN C:\MPTN\BIN\DHCPCD.EXE
"""


def provision(base, output, cache):
    with base.open("rb") as disk:
        mbr = disk.read(512)
    if len(mbr) != 512 or mbr[510:] != b"\x55\xaa" or mbr[446] != 0x80 or mbr[450] not in {4, 6, 14}:
        raise ValueError("Expected the Warp 4 master with an active FAT16 partition")
    offset = struct.unpack_from("<I", mbr, 454)[0] * 512
    package = download("os2-rtl8029-200.zip", DRIVER, SHA256, cache=cache)

    with tempfile.TemporaryDirectory(prefix=".os2-network-", dir=output.parent) as temporary:
        work = Path(temporary)
        image = work / "disk.img"
        subprocess.run(["cp", "--sparse=always", "--reflink=auto", base, image], check=True)
        volume = f"{image}@@{offset}"

        def put(name, content):
            path = work / Path(name).name
            path.write_bytes(content)
            subprocess.run(["mcopy", "-o", "-i", volume, path, f"::{name}"], check=True)

        config = subprocess.check_output(["mtype", "-i", volume, "::CONFIG.SYS"]).decode("ascii")
        null_device = r"DEVICE=C:\IBMCOM\MACS\NULLNDIS.OS2"
        sockets = r"DEVICE=C:\MPTN\PROTOCOL\AFOS2.SYS"
        ip_drivers = (r"DEVICE=C:\MPTN\PROTOCOL\AFINET.SYS", r"DEVICE=C:\MPTN\PROTOCOL\IFNDIS.SYS")
        if config.count(null_device) != 1 or config.count(sockets) != 1 or any(line in config for line in ip_drivers):
            raise ValueError("Expected the original Warp 4 MPTS configuration")
        startup = subprocess.run(["mdir", "-i", volume, "::STARTUP.CMD"], capture_output=True)
        if startup.returncode == 0 or b"not found" not in startup.stderr.lower():
            raise ValueError("Expected the master without a STARTUP.CMD")
        with ZipFile(package) as files:
            for name in ("PCIND.OS2", "RTL8029.NIF"):
                put(f"IBMCOM/MACS/{name}", files.read(f"OS2/{name}"))
        updated = config.replace(null_device, r"DEVICE=C:\IBMCOM\MACS\PCIND.OS2")
        updated = updated.replace(sockets, "\r\n".join((sockets, *ip_drivers)))
        put("CONFIG.SYS", updated.encode("ascii"))
        put("IBMCOM/PROTOCOL.INI", PROTOCOL.replace("\n", "\r\n").encode("ascii"))
        put("STARTUP.CMD", STARTUP.replace("\n", "\r\n").encode("ascii"))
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
