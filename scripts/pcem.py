#!/usr/bin/env python3
"""Provision the pinned PCem browser player with operator-supplied ROMs."""

import argparse
import hashlib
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
    "s3virge.bin": ("video/s3virge/s3virge.bin", 32768),
    "ibm_6277356_ega_card_u44_27128.bin": ("video/ega/ibm_6277356_ega_card_u44_27128.bin", 16384),
    "mda.rom": ("video/mda/mda.rom", 8192),
}

PROFILES = {
    "pcdos-100": ("IBM PC DOS 1.00", "ibmpc", 256, "mda", 1, False, 0),
    "pcdos-200": ("IBM PC DOS 2.00", "ibmxt", 256, "cga", 1, False, 0),
    "msdos-4-beta": ("Multitasking MS-DOS 4.0 Beta", "ibmxt", 256, "cga", 1, False, 0),
    "os2-debugger": ("IBM OS/2 1.0 Debugger", "ibmat", 4096, "ega", 2, False, 0),
    "os2-13": ("IBM OS/2 1.30", "ibmat", 4096, "vga", 5, True, 1),
    "os2-1302": ("IBM OS/2 1.30.2", "ami486", 32768, "vga", 5, True, 10),
    "chicago-58s": ("Windows Chicago Build 58s", "ami486", 32768, "vga", 5, True, 10),
    "os2-warp3": ("IBM OS/2 Warp 3", "ami486", 32768, "vga", 5, True, 10),
    "os2-warp4": ("IBM OS/2 Warp 4", "p55tvp4", 65536, "vga", 5, True, 7),
    "solaris-26": ("Sun Solaris 2.6", "p55tvp4", 65536, "vga", 5, True, 7),
    "winme": ("Windows Millennium Edition", "p55tvp4", 131072, "stealth3d_2000", 5, True, 7),
}

ERA_PROFILES = {
    # Display name, KiB of RAM, CPU table index, MiB of video RAM
    "pcdos-100": ("IBM PC 5150 · 8088 4.77 MHz", 256, 0, 4 / 1024),
    "pcdos-200": ("IBM PC XT · 8088 4.77 MHz", 640, 0, 16 / 1024),
    "msdos-4-beta": ("IBM PC XT · 8088 4.77 MHz", 640, 0, 16 / 1024),
    "os2-debugger": ("IBM PC AT · 80286 8 MHz", 8192, 1, 0.25),
    "os2-13": ("IBM PC AT · 80286 8 MHz", 4096, 1, 0.25),
    "os2-1302": ("AMI 486 · Intel 486DX2/66", 32768, 10, 0.25),
    "chicago-58s": ("AMI 486 · Intel 486DX2/66", 32768, 10, 0.25),
    "os2-warp3": ("AMI 486 · Intel DX4/100", 65536, 12, 0.25),
    "os2-warp4": ("ASUS P/I-P55TVP4 · Pentium 200", 131072, 8, 0.25),
    "solaris-26": ("ASUS P/I-P55TVP4 · Pentium MMX 233", 131072, 11, 0.25),
    "winme": ("ASUS P/I-P55TVP4 · Pentium MMX 233 · S3 ViRGE", 131072, 11, 4),
}
ERA_PROFILE_VERSION = "era-v2"

# The core ignores the PS/2 mouse command 0xEA, "set stream mode". Solaris waits for its reply,
# so the X server never draws. Entry 0xEA of the jump table in mouse_ps2_write() now goes to the
# handler for 0xE6, which acknowledges it. The mouse is always in stream mode, and the scaling
# flag that 0xE6 clears only appears in status replies.
CORE_SHA256 = "26ddc87421a7f7a842e12a76f4e83b578cf6c1c64c40e2893e390d0a47d9e377"
MOUSE_REPLY_OFFSET = 0x1F1512
MOUSE_CORE_SHA256 = "5d6cb5caec3cd3a61acaf28edffd98fc94d2e5b3660621c8cc25fe1baca11693"

# A guest that ejects its CD calls image_eject(), which is empty, so the disc stays in the drive.
# The CD function table gets a new function that clears image_path. The drive then reports that it
# has no disc, and the page reads the same byte to update its Disk drives drawer.
IMAGE_PATH_ADDRESS = 0x622A50
EJECT_SLOT_OFFSET = 0x304B
FIRST_ADDED_FUNCTION = 6328
VOID_TYPE = 7
FUNCTION_SECTION, CODE_SECTION = 3, 10

WEB_FILES = ("index.html", "coi-sw.js", "css", "js", "pcem")


def prepare_fast_start(destination):
    """Add a launcher that stages the pinned firmware before the core scans it."""
    html = (destination / "index.html").read_text(encoding="utf-8")
    script = '<script src="js/main.js" type="module"></script>'
    import_map = '<script type="importmap">{"imports":{"./js/emulator.js":"./js/emulator-fast.js"}}</script>'
    emulator = (destination / "js/emulator.js").read_text(encoding="utf-8")
    start = "    this.Module = await window.createPCem(moduleConfig);"
    if html.count(script) != 1 or emulator.count(start) != 1:
        raise ValueError("The pinned PCem startup code changed. Update the firmware preloader integration.")
    sizes = json.dumps({name: size for name, (_, size) in ROMS.items()})
    boot = (
        "    onProgress?.('Loading machine firmware…', 65);\n"
        f"    Object.assign(moduleConfig, await preloadRoms({sizes}));\n"
        "    onProgress?.('Starting core…', 85);\n" + start
    )
    emulator = "import { preloadRoms } from './rom-preload.js';\n" + emulator.replace(start, boot)
    preloader = ROOT / "deploy/pcem-rom-preload.js"
    atomic_write(destination / "js/rom-preload.js", lambda handle: handle.write(preloader.read_bytes()))
    atomic_write(destination / "js/emulator-fast.js", lambda handle: handle.write(emulator.encode()))
    # Publish the discoverable entry point after its modules are in place.
    launcher = html.replace(script, f"{import_map}\n{script}")
    atomic_write(destination / "index-fast.html", lambda handle: handle.write(launcher.encode()))
    prepare_cache_launcher(destination)
    prepare_mouse_launcher(destination)
    prepare_eject_launchers(destination)


def prepare_cache_launcher(destination):
    launcher = (destination / "index-fast.html").read_text(encoding="utf-8")
    emulator = (destination / "js/emulator-fast.js").read_text(encoding="utf-8")
    reference = "./js/emulator-fast.js"
    fetch = "fetch(entry.url, { headers: { Range:"
    if launcher.count(reference) != 1 or emulator.count(fetch) != 2:
        raise ValueError("The pinned PCem range reader changed.")
    module = ROOT / "deploy/pcem-startup-reads.js"
    atomic_write(destination / "js/pcem-startup-reads-v4.js", lambda handle: handle.write(module.read_bytes()))
    emulator = "import { fetchDiskRange } from './pcem-startup-reads-v4.js';\n" + emulator.replace(
        fetch, "fetchDiskRange(entry.url, { headers: { Range:"
    )
    atomic_write(destination / "js/emulator-cache-v4.js", lambda handle: handle.write(emulator.encode()))
    launcher = launcher.replace(reference, "./js/emulator-cache-v4.js")
    atomic_write(destination / "index-cache-v4.html", lambda handle: handle.write(launcher.encode()))


def acknowledge_stream_mode(core):
    if hashlib.sha256(core).hexdigest() != CORE_SHA256:
        raise ValueError("The pinned PCem core changed. Locate the mouse command table again.")
    patched = bytearray(core)
    patched[MOUSE_REPLY_OFFSET] = 0
    if hashlib.sha256(patched).hexdigest() != MOUSE_CORE_SHA256:
        raise ValueError("The patched PCem core has an unexpected checksum.")
    return bytes(patched)


def prepare_mouse_launcher(destination):
    """Add a cache launcher whose core answers every command Solaris sends to the mouse."""
    launcher = (destination / "index-cache-v4.html").read_text(encoding="utf-8")
    emulator = (destination / "js/emulator-cache-v4.js").read_text(encoding="utf-8")
    reference = "./js/emulator-cache-v4.js"
    locate = "locateFile: (f) => 'pcem/' + f + '?' + BUILD_TAG,"
    if launcher.count(reference) != 1 or emulator.count(locate) != 1:
        raise ValueError("The pinned PCem core loader changed.")
    core = acknowledge_stream_mode((destination / "pcem/pcem.wasm").read_bytes())
    atomic_write(destination / "pcem/pcem-mouse-v1.wasm", lambda handle: handle.write(core))
    emulator = emulator.replace(
        locate, "locateFile: (f) => 'pcem/' + f.replace(/^pcem\\.wasm$/, 'pcem-mouse-v1.wasm') + '?' + BUILD_TAG,"
    )
    atomic_write(destination / "js/emulator-mouse-v2.js", lambda handle: handle.write(emulator.encode()))
    launcher = launcher.replace(reference, "./js/emulator-mouse-v2.js")
    atomic_write(destination / "index-mouse-v2.html", lambda handle: handle.write(launcher.encode()))


def leb128(value):
    """Encode an unsigned number the way WebAssembly stores sizes and indexes."""
    encoded = bytearray()
    while value > 0x7F:
        encoded.append(value & 0x7F | 0x80)
        value >>= 7
    return bytes(encoded + bytes([value]))


def read_leb128(core, offset):
    value = shift = 0
    while True:
        byte = core[offset]
        offset += 1
        value |= (byte & 0x7F) << shift
        shift += 7
        if byte < 0x80:
            return value, offset


def append_to_section(core, section, entry):
    """Add one entry to the end of a WebAssembly section that starts with its entry count."""
    offset = 8
    while core[offset] != section:
        size, start = read_leb128(core, offset + 1)
        offset = start + size
    size, start = read_leb128(core, offset + 1)
    count, entries = read_leb128(core, start)
    contents = leb128(count + 1) + core[entries:start + size] + entry
    return core[:offset + 1] + leb128(len(contents)) + contents + core[start + size:]


def eject_from_guest(core):
    """Point the CD drive's eject entry at a new function that empties the drive."""
    slot = leb128(FIRST_ADDED_FUNCTION)
    core = core[:EJECT_SLOT_OFFSET] + slot + core[EJECT_SLOT_OFFSET + len(slot):]
    # No locals; i32.const image_path; i32.const 0; i32.store8; end.
    body = b"\x00\x41" + leb128(IMAGE_PATH_ADDRESS) + b"\x41\x00\x3a\x00\x00\x0b"
    core = append_to_section(core, CODE_SECTION, leb128(len(body)) + body)
    return append_to_section(core, FUNCTION_SECTION, leb128(VOID_TYPE))


def prepare_eject_launchers(destination):
    """Add launchers whose core empties the CD drive when the guest ejects the disc."""
    core = (destination / "pcem/pcem.wasm").read_bytes()
    mouse_core = acknowledge_stream_mode(core)
    prepare_eject_launcher(destination, "cache-v4", "eject-v1", core, "'pcem/' + f + '?'",
                           "'pcem/' + f.replace(/^pcem\\.wasm$/, 'pcem-eject-v1.wasm') + '?'")
    prepare_eject_launcher(destination, "mouse-v2", "mouse-eject-v1", mouse_core,
                           "'pcem-mouse-v1.wasm'", "'pcem-mouse-eject-v1.wasm'")


def prepare_eject_launcher(destination, source, name, core, core_path, patched_path):
    launcher = (destination / f"index-{source}.html").read_text(encoding="utf-8")
    emulator = (destination / f"js/emulator-{source}.js").read_text(encoding="utf-8")
    reference = f"./js/emulator-{source}.js"
    method = "  cdEject() {"
    if launcher.count(reference) != 1 or emulator.count(core_path) != 1 or emulator.count(method) != 1:
        raise ValueError("The pinned PCem core loader changed.")
    atomic_write(destination / f"pcem/pcem-{name}.wasm", lambda handle: handle.write(eject_from_guest(core)))
    emulator = emulator.replace(core_path, patched_path).replace(
        method, f"  cdInserted() {{ return this.Module.HEAPU8[{IMAGE_PATH_ADDRESS:#x}] !== 0; }}\n{method}")
    atomic_write(destination / f"js/emulator-{name}.js", lambda handle: handle.write(emulator.encode()))
    launcher = launcher.replace(reference, f"./js/emulator-{name}.js")
    atomic_write(destination / f"index-{name}.html", lambda handle: handle.write(launcher.encode()))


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


def at_cmos(floppies, extended, *, disk_type=0, fpu=False):
    """Build the common AT CMOS fields used across the three firmware families."""
    cmos = bytearray(128)
    cmos[0x0A:0x0E] = bytes((0x26, 0x02, 0, 0x80))
    cmos[0x10] = floppies
    cmos[0x12] = 0xF0 if disk_type else 0
    cmos[0x14] = 0x43 if fpu else 0x41
    struct.pack_into("<HH", cmos, 0x15, 640, extended)
    cmos[0x19] = disk_type
    struct.pack_into("<H", cmos, 0x30, extended)
    cmos[0x32] = 0x20
    return seal_cmos(cmos)


def seal_cmos(cmos):
    struct.pack_into(">H", cmos, 0x2E, sum(cmos[0x10:0x2E]))
    return cmos


def ami_cmos():
    """ALi M1429 AMIBIOS setup defaults with the 504 MiB IDE disk detected."""
    cmos = at_cmos(0x44, 31744, disk_type=47, fpu=True)
    cmos[0x11], cmos[0x13] = 0xBB, 0xBC
    # Standard Setup's type 47 parameters are 1024 cylinders, 16 heads,
    # no write precompensation, landing cylinder 1024 and 63 sectors.
    cmos[0x1B:0x24] = bytes.fromhex("00 04 10 ff ff 08 00 04 3f")
    cmos[0x2D] = 0x1F
    # Advanced CMOS and chipset setup values saved by this pinned ROM.
    cmos[0x32:0x60] = bytes.fromhex(
        "19 f3 00 0f 01 80 00 00 00 00 00 00 03 b6"
        "20 0a 10 1f 0f 00 0f 69 01 08 40 00 00 00 00 00"
        "21 00 64 5b 88 65 00 30 00 00 00 00 00 00 00 00"
    )
    cmos[0x61:] = b"\xff" * (len(cmos) - 0x61)
    return seal_cmos(cmos)


def firmware(exhibit):
    if exhibit == "os2-debugger":
        return "at", at_cmos(0x22, 3456)
    if exhibit == "os2-13":
        return "at", at_cmos(0x44, 3456, disk_type=2)
    if exhibit in {"os2-1302", "os2-warp3", "chicago-58s"}:
        cmos = ami_cmos()
        if exhibit == "os2-1302":
            # The installer restarts from A: after partitioning its hard disk.
            cmos[0x2D] |= 0x20
            cmos[0x33] &= ~1
        if exhibit == "chicago-58s":
            # The DOS installer base was built with 128 cylinders, 16 heads and 63 sectors.
            cmos[0x1B:0x1D] = cmos[0x21:0x23] = (128).to_bytes(2, "little")
        return "ami486", seal_cmos(cmos)
    if exhibit in {"os2-warp4", "solaris-26", "winme"}:
        cmos = at_cmos(0x44, 64512, disk_type=47, fpu=True)
        # Award setup captured with the onboard floppy controller enabled,
        # A: before C: in the boot order and the primary IDE disk on Auto.
        cmos[0x26:0x2E] = bytes.fromhex("20 08 10 ff ff 1f 08 3f")
        cmos[0x33] = 0x80
        cmos[0x3D:0x43] = bytes.fromhex("9b 00 18 00 04 01")
        return "p55tvp4", seal_cmos(cmos)
    return None


def prepare_era_profiles(destination):
    profiles = destination / "profiles"
    manifest = {}
    for exhibit, (machine, ram, cpu, video) in ERA_PROFILES.items():
        variants = [exhibit]
        if exhibit in {"os2-warp4", "winme"}:
            variants.append(f"{exhibit}-pci")
        elif exhibit == "solaris-26":
            variants.append("solaris-26-ne2000")
        for variant in variants:
            profile = json.loads((profiles / f"{variant}.json").read_text())
            profile.update(mem_kb=ram, cpu=cpu)
            if profile.get("nvr") and profile["machine"] in {"ibmat", "ami486", "p55tvp4"}:
                nvram = profile["nvr"][0]
                data = bytearray((profiles / nvram["url"]).read_bytes())
                extended = ram - (640 if profile["machine"] == "ibmat" else 1024)
                for offset in (0x17, 0x30):
                    struct.pack_into("<H", data, offset, min(extended, 64512))
                nvram["url"] = f"{variant}-{ERA_PROFILE_VERSION}.nvr"
                atomic_write(profiles / nvram["url"], lambda out: out.write(seal_cmos(data)))
            filename = f"{variant}-{ERA_PROFILE_VERSION}.json"
            atomic_write(profiles / filename, lambda out: out.write(json.dumps(profile, indent=2).encode()))
            manifest[variant] = {"file": filename, "machine": machine, "ram": ram / 1024, "video": video}
    atomic_write(profiles / f"{ERA_PROFILE_VERSION}.json", lambda out: out.write(json.dumps(manifest, indent=2).encode()))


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

    for exhibit, (name, machine, ram, video, floppy, hard_disk, cpu) in PROFILES.items():
        network = exhibit in {"os2-13", "os2-1302", "os2-warp3", "os2-warp4", "winme"}
        profile = {
            "version": 1, "name": name, "machine": machine, "mem_kb": ram, "gfxcard": video,
            "cpu_manufacturer": 0, "cpu": cpu, "fpu": "none",
            "netcard": "ne2000" if network else "", "net_mode": "local" if network else "off",
            "fdd": [{"type": floppy}, {"type": floppy}],
            "hdd_controller": "ide" if hard_disk else "none",
            "cdrom": {"enabled": exhibit.startswith("os2-warp") or exhibit == "winme", "channel": 2},
            "mouse_type": 3 if machine == "p55tvp4" else 0,
        }
        if nvram := firmware(exhibit):
            model, data = nvram
            filename = f"{exhibit}.nvr"
            atomic_write(destination / "profiles" / filename, lambda handle: handle.write(data))
            profile["nvr"] = [{"name": f"web.{model}.nvr", "url": filename}]
        if exhibit in {"solaris-26", "winme"}:
            profile["hdd"] = [{"cylinders": 2080, "heads": 16, "sectors": 63}]
            if exhibit == "solaris-26":
                profile["cdrom"]["channel"] = 1
        if exhibit == "os2-13":
            # IBM AT BIOS drive type 2 (ST-225).
            geometry = {"cylinders": 615, "heads": 4, "sectors": 17}
            disk_size = 615 * 4 * 17 * 512
            disk_name = "at-type-2.img"
            atomic_write(destination / "profiles" / disk_name, lambda handle: handle.truncate(disk_size))
            profile["hdd"] = [geometry]
        if exhibit == "chicago-58s":
            profile["hdd"] = [{"cylinders": 128, "heads": 16, "sectors": 63}]
        atomic_write(destination / "profiles" / f"{exhibit}.json",
                     lambda handle: handle.write(json.dumps(profile, indent=2).encode()))
        if exhibit in {"os2-warp4", "solaris-26", "winme"}:
            name, card = ("ne2000", "ne2000") if exhibit == "solaris-26" else ("pci", "rtl8029as")
            network_profile = {**profile, "netcard": card, "net_mode": "local"}
            atomic_write(destination / "profiles" / f"{exhibit}-{name}.json",
                         lambda handle: handle.write(json.dumps(network_profile, indent=2).encode()))
    atomic_write(destination / "index.json", lambda handle: handle.write(json.dumps(list(PROFILES)).encode()))
    prepare_era_profiles(destination)
    prepare_fast_start(destination)
    print(f"Prepared PCem {REVISION[:8]} with {len(PROFILES)} profiles at {destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--roms", type=Path, help="Operator-supplied 86Box ROM directory")
    parser.add_argument("--runtime", type=Path, required=True, help="Private runtime directory")
    update = parser.add_mutually_exclusive_group()
    update.add_argument("--era-profiles-only", action="store_true", help="Prepare era profiles from a staged PCem runtime")
    update.add_argument("--cache-launcher-only", action="store_true", help="Prepare the startup cache launcher")
    update.add_argument("--eject-launchers-only", action="store_true", help="Prepare the launchers that follow guest CD ejects")
    update.add_argument("--mouse-launcher-only", action="store_true", help="Prepare the Solaris mouse launcher")
    parser.add_argument("--checkout", type=Path, default=ROOT / ".infinite-pc" / "pcem")
    args = parser.parse_args()
    if args.era_profiles_only:
        prepare_era_profiles(args.runtime / "pcem")
        return
    if args.cache_launcher_only:
        prepare_cache_launcher(args.runtime / "pcem")
        return
    if args.eject_launchers_only:
        prepare_eject_launchers(args.runtime / "pcem")
        return
    if args.mouse_launcher_only:
        prepare_mouse_launcher(args.runtime / "pcem")
        return
    if not args.roms:
        parser.error("--roms is required to prepare a full runtime")
    load_upstream(args.checkout)
    prepare(args.checkout, args.runtime, args.roms)


if __name__ == "__main__":
    main()
