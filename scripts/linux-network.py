#!/usr/bin/env python3
"""Configure Ethernet on an installed Red Hat 4.2 or Mandrake 6.1 image."""

import argparse
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


def root_partition(disk, exhibit):
    def read_entry(source, sector, offset):
        source.seek(sector * 512 + 446 + offset * 16)
        entry = source.read(16)
        return entry[4], *struct.unpack_from("<II", entry, 8)

    with disk.open("rb") as source:
        if exhibit == "redhat-42":
            kind, first, size = read_entry(source, 0, 0)
        else:
            kind, extended, _ = read_entry(source, 0, 1)
            if kind not in {5, 15}:
                raise ValueError("Expected Mandrake's extended partition")
            logical = extended
            for _ in range(2):
                _, relative, _ = read_entry(source, logical, 1)
                if not relative:
                    raise ValueError("Expected Mandrake's /dev/hda7 root partition")
                logical = extended + relative
            kind, first, size = read_entry(source, logical, 0)
            first += logical
    if kind != 0x83 or not first or not size or (first + size) * 512 > disk.stat().st_size:
        raise ValueError("Expected an ext2 Linux root partition")
    return first * 512, size * 512


def write_file(volume, work, name, data, mode="0100644", replace=False):
    file = work / Path(name).name
    file.write_bytes(data)
    commands = [f'rm "{name}"'] if replace else []
    commands.extend([f'write "{file}" "{name}"', f'set_inode_field "{name}" mode {mode}'])
    for command in commands:
        run("debugfs", "-w", "-R", command, volume)
    if run("debugfs", "-R", f'cat "{name}"', volume) != data:
        raise ValueError(f"Could not write {name}")


def provision(exhibit, base, output, cd):
    offset, length = root_partition(base, exhibit)
    with tempfile.TemporaryDirectory(prefix="infinite-pc-linux-network-") as temporary:
        work = Path(temporary)
        volume = work / "root.img"
        run("dd", f"if={base}", f"of={volume}", "bs=1M", "iflag=skip_bytes,count_bytes",
            f"skip={offset}", f"count={length}", "conv=sparse", "status=none")

        fstab = run("debugfs", "-R", "cat /etc/fstab", volume)
        root = b"/dev/hda1" if exhibit == "redhat-42" else b"/dev/hda7"
        if not any(line.split()[:3] == [root, b"/", b"ext2"] for line in fstab.splitlines()):
            raise ValueError("Could not identify the root filesystem")

        module_file = "/etc/conf.modules"
        modules = run("debugfs", "-R", f"cat {module_file}", volume)
        if b"alias eth0 " in modules:
            raise ValueError("The source already configures eth0")
        if exhibit == "redhat-42":
            modules += b"alias eth0 ne\noptions ne io=0x300 irq=10\n"
            boot_protocol = "dhcp"
        else:
            modules += b"alias eth0 ne2k-pci\n"
            boot_protocol = "pump"
            rpm = work / "pump.rpm"
            rpm.write_bytes(run("7z", "x", "-tiso", "-so", cd, "Mandrake/RPMS/pump-0.6.7-2mdk.i586.rpm"))
            archive = run("7z", "x", "-so", rpm)
            pump = subprocess.run(["cpio", "--extract", "--to-stdout", "--quiet", "sbin/pump"],
                                  input=archive, capture_output=True, check=True).stdout
            if not pump.startswith(b"\x7fELF"):
                raise ValueError("Expected the original Mandrake pump executable")
            write_file(volume, work, "/sbin/pump", pump, "0100755")
        write_file(volume, work, module_file, modules, replace=True)

        network_file = "/etc/sysconfig/network"
        network = run("debugfs", "-R", f"cat {network_file}", volume)
        if exhibit == "mandrake-61":
            if b"NETWORKING=false" not in network:
                raise ValueError("Expected the original Mandrake networking setting")
            write_file(volume, work, network_file, network.replace(b"NETWORKING=false", b"NETWORKING=yes"), replace=True)
        config = f"DEVICE=eth0\nONBOOT=yes\nBOOTPROTO={boot_protocol}\n".encode("ascii")
        write_file(volume, work, "/etc/sysconfig/network-scripts/ifcfg-eth0", config)

        with tempfile.TemporaryDirectory(prefix=".linux-network-", dir=output.parent) as staging:
            candidate = Path(staging) / "disk.img"
            run("cp", "--sparse=always", "--reflink=auto", base, candidate)
            with candidate.open("r+b") as target, volume.open("rb") as source:
                target.seek(offset)
                shutil.copyfileobj(source, target, 1024 * 1024)
            os.link(candidate, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exhibit", choices=("redhat-42", "mandrake-61"))
    parser.add_argument("base", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cd", type=Path, help="Mandrake 6.1 installation CD containing the pump package")
    args = parser.parse_args()
    if args.exhibit == "mandrake-61" and args.cd is None:
        parser.error("--cd is required for Mandrake")
    provision(args.exhibit, args.base, args.output, args.cd)


if __name__ == "__main__":
    main()
