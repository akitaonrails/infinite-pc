#!/usr/bin/env python3
"""Provision the pinned PCem browser player with operator-supplied ROMs."""

import argparse
import json
from pathlib import Path
import struct
import subprocess
import tempfile

from media import ROOT, atomic_write

UPSTREAM = "https://github.com/va3jfl/PCem-WebAssembly.git"
REVISION = "1a3c3de7eb14ea59131f9a7b02a8a7d0c8127b35"

# PCem uses a different layout for the same ROMs in the 86Box collection.
ROMS = {
    "ibmpc/pc102782.bin": ("machines/ibmpc82/pc102782.bin", 8192),
    "ibmpc/ibm-basic-1.10.rom": ("machines/ibmpc82/ibm-basic-1.10.rom", 32768),
    "ibmxt/5000027.u19": ("machines/ibmxt/5000027.u19", 32768),
    "ibmxt/1501512.u18": ("machines/ibmxt/1501512.u18", 32768),
    "ibmat/62x0820.u27": ("machines/ibmat/62x0820.u27", 32768),
    "ibmat/62x0821.u47": ("machines/ibmat/62x0821.u47", 32768),
    "ami486/ami486.bin": ("machines/ali1429/ami486.BIN", 65536),
    "p55tvp4/tv5i0204.awd": ("machines/p55tvp4/0204_128.BIN", 131072),
    "ibm_vga.bin": ("video/vga/ibm_vga.bin", 32768),
    "ibm_6277356_ega_card_u44_27128.bin": ("video/ega/ibm_6277356_ega_card_u44_27128.bin", 16384),
    "mda.rom": ("video/mda/mda.rom", 8192),
}

PROFILES = {
    "pcdos-100": ("IBM PC DOS 1.00", "ibmpc", 256, "cga", 1, False),
    "pcdos-200": ("IBM PC DOS 2.00", "ibmxt", 256, "cga", 1, False),
    "os2-debugger": ("IBM OS/2 1.0 Debugger", "ibmat", 1024, "ega", 2, False),
    "os2-13": ("IBM OS/2 1.30", "ibmat", 8192, "vga", 5, True),
    "os2-warp3": ("IBM OS/2 Warp 3", "ami486", 32768, "vga", 5, True),
    "os2-warp4": ("IBM OS/2 Warp 4", "p55tvp4", 65536, "vga", 5, True),
}

WEB_FILES = ("index.html", "coi-sw.js", "css", "js", "pcem")


def git(*args, cwd):
    return subprocess.check_output(["git", *args], cwd=cwd).strip().decode()


def load_upstream(checkout):
    if not (checkout / ".git").is_dir():
        checkout.mkdir(parents=True, exist_ok=True)
        git("init", "--quiet", cwd=checkout)
    try:
        git("cat-file", "-e", f"{REVISION}^{{commit}}", cwd=checkout)
    except subprocess.CalledProcessError:
        git("fetch", "--quiet", "--depth=1", UPSTREAM, REVISION, cwd=checkout)
    git("-c", "advice.detachedHead=false", "checkout", "--quiet", "--detach", REVISION, cwd=checkout)


def at_cmos():
    """IBM AT setup for a 1 MiB EGA machine with two 1.2 MB floppies."""
    cmos = bytearray(128)
    cmos[0x0D] = 0x80
    cmos[0x10] = 0x22
    cmos[0x14] = 0x41
    struct.pack_into("<HH", cmos, 0x15, 640, 384)
    struct.pack_into(">H", cmos, 0x2E, sum(cmos[0x10:0x2E]))
    struct.pack_into("<H", cmos, 0x30, 384)
    return cmos


def prepare(checkout, runtime, roms):
    destination = runtime / "pcem"
    with tempfile.TemporaryDirectory(prefix="infinite-pc-pcem-") as temporary:
        # Take files from the verified Git tree, independent of local checkout edits.
        source = Path(temporary)
        archive = source / "source.tar"
        subprocess.run(
            ["git", "archive", "--format=tar", "-o", archive, REVISION, "web", "COPYING"],
            cwd=checkout, check=True,
        )
        subprocess.run(["tar", "-xf", archive, "-C", source], check=True)
        for name in WEB_FILES:
            item = source / "web" / name
            files = sorted(item.rglob("*")) if item.is_dir() else [item]
            for path in files:
                if path.is_file():
                    relative = path.relative_to(source / "web")
                    atomic_write(destination / relative, lambda handle: handle.write(path.read_bytes()))
        atomic_write(destination / "COPYING", lambda handle: handle.write((source / "COPYING").read_bytes()))
    source_paths = ["COPYING", "CMakeLists.txt", "README.md", "build.sh", "core", "wasm", "tools",
                    "web/index.html", "web/coi-sw.js", "web/js", "web/css"]
    atomic_write(destination / "source.tar.gz", lambda handle: subprocess.run(
        ["git", "archive", "--format=tar.gz", REVISION, *source_paths], cwd=checkout, stdout=handle, check=True,
    ))

    for target, (relative, size) in ROMS.items():
        path = roms / relative
        data = path.read_bytes()
        if len(data) != size:
            raise ValueError(f"{path}: expected {size} bytes")
        atomic_write(destination / "roms" / target, lambda handle: handle.write(data))

    for exhibit, (name, machine, ram, video, floppy, hard_disk) in PROFILES.items():
        profile = {
            "version": 1, "name": name, "machine": machine, "mem_kb": ram, "gfxcard": video,
            "cpu_manufacturer": 0, "cpu": 0, "fpu": "none", "netcard": "", "net_mode": "off",
            "fdd": [{"type": floppy}, {"type": floppy}],
            "hdd_controller": "ide" if hard_disk else "none",
            "cdrom": {"enabled": hard_disk, "channel": 2},
            "mouse_type": 3 if hard_disk else 0,
        }
        if exhibit == "os2-debugger":
            atomic_write(destination / "profiles" / "at-debugger.nvr", lambda handle: handle.write(at_cmos()))
            profile["nvr"] = [{"name": "web.at.nvr", "url": "at-debugger.nvr"}]
        atomic_write(destination / "profiles" / f"{exhibit}.json",
                     lambda handle: handle.write(json.dumps(profile, indent=2).encode()))
    atomic_write(destination / "index.json", lambda handle: handle.write(json.dumps(list(PROFILES)).encode()))
    print(f"Prepared PCem {REVISION[:8]} with {len(PROFILES)} profiles at {destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--roms", type=Path, required=True, help="Operator-supplied 86Box ROM directory")
    parser.add_argument("--runtime", type=Path, required=True, help="Private runtime directory")
    parser.add_argument("--checkout", type=Path, default=ROOT / ".infinite-pc" / "pcem")
    args = parser.parse_args()
    load_upstream(args.checkout)
    prepare(args.checkout, args.runtime, args.roms)


if __name__ == "__main__":
    main()
