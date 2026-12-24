#!/usr/bin/env python3
"""Add the Infinite PC quick-start guide to copies of provisioned guest disks."""

import argparse
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import tempfile
from zipfile import ZipFile

from media import CATALOG, checksum


DOS = {
    "pcdos-100": (
        "A:  IBM PC DOS boot disk. DIR lists commands and BASIC samples.",
        "B:  Mount VisiCalc or another program from Software library.",
        "    For example, mount VisiCalc in B: and enter B: then VC.",
        "    Use My Floppies to make a writable 160 KB data disk.",
        "This PC has floppy drives only. Save your work to a data floppy.",
    ),
    "pcdos-200": (
        "A:  IBM PC DOS boot disk. DIR lists the supplied utilities.",
        "B:  Mount a program disk or a 360 KB data disk from My Floppies.",
        "    Enter B: and then DIR to see the mounted disk's files.",
        "This PC has floppy drives only. Save your work to a data floppy.",
    ),
    "msdos-4-beta": (
        r"A:  MS-DOS beta boot disk. A:\BIN has the beta utilities.",
        "    TYPE README displays the original release notes.",
        "B:  Mount a 360 KB program or data disk. Enter B: then DIR.",
        "This PC has floppy drives only. Save your work to a data floppy.",
    ),
    "msdos-330": (
        r"C:  DOS and utilities in C:\DOS. Install programs and save here.",
        "D:  Optional Saved HD, if attached under Boot options.",
        r"E:  Read-only tools CD. Try E:\NC\NC or TYPE E:\README.TXT.",
        "A: and B:  Mount programs or writable disks from My Floppies.",
        "For multi-disk installers, keep the same drive and use Mount next disk.",
        "Use Home to suspend. Reset restarts DOS and keeps your C: files.",
    ),
    "msdos-622": (
        r"C:  DOS in C:\DOS, plus DEMOS and GAMES. Install and save on C:.",
        "D:  Optional Saved HD, if attached under Boot options.",
        r"E:  Read-only tools CD. Try E:\QEDIT\Q or TYPE E:\README.TXT.",
        "A: and B:  Mount programs or writable disks from My Floppies.",
        "For multi-disk installers, keep the same drive and use Mount next disk.",
        "Use Home to suspend. Reset restarts DOS and keeps your C: files.",
    ),
    "freedos": (
        r"C:  FreeDOS in C:\FREEDOS. Install programs and save your work here.",
        "D:  Read-only Library CD by default. The letter can change when you",
        "    attach Saved HD. Run CDROM STATUS to check the current letter.",
        "A: and B:  Mount programs or writable disks from My Floppies.",
        "For multi-disk installers, keep the same drive and use Mount next disk.",
        "Use Home to suspend. Reset restarts DOS and keeps your C: files.",
    ),
}

# On systems without a file-backed desktop, put the guide beside the shell
# or on the guest drive the graphical file manager can already open.
FAT_FILES = {
    "gem": ("README.TXT",),
    "geos": ("README.TXT", "GEOS20/README.TXT"),
    "win-101": ("README.TXT",),
    "win-203": ("WINDOWS/README.TXT",),
    "win-30": ("README.TXT",),
    "win-31": ("README.TXT",),
    "os2-debugger": ("README.TXT",),
    "os2-13": ("README.TXT",),
    "os2-warp3": ("DESKTOP/README.TXT",),
    "os2-warp4": ("DESKTOP/README.TXT",),
    "chicago-58s": ("CHICAGO/DESKTOP/README.TXT",),
    "win95": ("WINDOWS/Desktop/README.TXT",),
    "win98se": ("WINDOWS/Desktop/README.TXT",),
    "winme": ("WINDOWS/Desktop/README.TXT",),
    "winnt-31": ("README.TXT",),
    "winnt-40": ("WINNT/Profiles/All Users/Desktop/README.TXT",),
}
PCEM = {"pcdos-100", "pcdos-200", "msdos-4-beta", "os2-debugger", "os2-13",
        "os2-warp3", "os2-warp4", "chicago-58s", "winme"}
FLOPPY_ONLY = {"pcdos-100", "pcdos-200", "msdos-4-beta", "os2-debugger", "win-101"}
DOS_SB16 = {"msdos-330", "msdos-622", "freedos"}
BLASTER = b"SET BLASTER=A220 I5 D1 H5 P330 T6"
SOUND_GUIDE = b"Sound Blaster 16: port 220h, IRQ 5, DMA 1, high DMA 5."
FAT_TYPES = {1, 4, 6, 11, 12, 14}
NTFS_FILES = {"win2000": "/Documents and Settings/All Users/Desktop/README.TXT"}
LINUX_FILES = {
    "redhat-42": (1, "/root/README.TXT"),
    "mandrake-61": (7, "/home/visitor/Desktop/README.TXT"),
}


def guide(exhibit, bbs=False):
    heading = f"Infinite PC / {CATALOG[exhibit]['name']}"
    if exhibit in DOS:
        lines = [heading, "-" * len(heading), "", *DOS[exhibit]]
        lines += ["", "Open Software library to find period programs and games."]
        if exhibit in DOS_SB16:
            lines.append(SOUND_GUIDE.decode("ascii"))
        if bbs:
            lines += [r"Install Terminate to C:\TER500 from the Software library CD.",
                      r"Run C:\BBS.BAT. Use COM1 and dial ATDT1 for Bottomless Abyss.",
                      "Save the install on your personal C: disk before leaving."]
        if exhibit not in {"pcdos-100", "pcdos-200", "msdos-4-beta"}:
            lines.append(r"Read this again with TYPE C:\README.TXT.")
    elif exhibit in LINUX_FILES:
        lines = [heading, "-" * len(heading), "",
                 "Use the desktop's file manager or a terminal to browse files.",
                 "Save files in your home directory. Your disk is private to this",
                 "browser. Use Home to suspend, or Reset to restart the guest.", "",
                 "Mount an image from Software library or Disk drives. The guest",
                 "must also mount it before files on the volume become visible.",
                 "If you use the terminal, unmount a volume before ejecting it.", "",
                 "Click the screen for keyboard input. Esc releases the mouse."]
    else:
        lines = [heading, "-" * len(heading), ""]
        if exhibit in FLOPPY_ONLY:
            lines += ["A: is the boot floppy. Mount extra disks in B:.",
                      "Use My Floppies to create or download a writable data floppy."]
        elif exhibit == "gem":
            lines += ["Open the C: drive icon to browse files, including this README."]
        elif exhibit == "geos":
            lines += [r"Use GeoManager to browse C:\GEOS20 and the mounted floppies."]
        elif exhibit in {"os2-warp3", "os2-warp4"}:
            lines += ["Open Drives, then D:, to browse a mounted CD.",
                      "For WordPerfect 5.2, mount its CD and open USINSTAL\\INSTALL.EXE."]
        elif exhibit in {"win-30", "win-31", "winnt-31", "os2-13"}:
            lines += [r"Use File Manager to browse C:\ and the mounted drives."]
        elif exhibit in {"win-203", "chicago-58s"}:
            lines += ["Open the drive icon to browse files and mounted media."]
        else:
            lines += ["Open My Computer to browse your drives and mounted media."]
        if exhibit not in FLOPPY_ONLY:
            lines += ["Install to C: and save your work there. C: is your personal copy."]
        lines += ["", "Software library mounts original program and game disks.",
                  "When Setup asks for another disk, choose Mount next disk and",
                  "return to Setup. Keep each disk in the same drive."]
        if exhibit in PCEM and exhibit not in FLOPPY_ONLY:
            lines += ["", "Use Personal storage to save your personal disk in this browser.",
                      "Returning Home saves that disk. The next boot starts the OS again."]
        elif exhibit not in FLOPPY_ONLY:
            lines += ["", "Use Home to suspend and return later in this browser.",
                      "Reset restarts the guest and keeps changes to your personal disk."]
        release = "Ctrl+End" if exhibit in PCEM else "Esc"
        lines += ["", "Click the guest screen to send keyboard input to the guest.",
                  f"Press {release} to release captured mouse input."]
    if len(lines) > 22 or any(len(line) >= 80 for line in lines):
        raise ValueError(f"{exhibit}: quick-start guide exceeds its display budget")
    return ("\r\n".join(lines) + "\r\n").encode("ascii")


def partition(path, drive):
    if drive == "fda":
        return 0, 0, path.stat().st_size // 512
    with path.open("rb") as image:
        mbr = image.read(512)
    entries = [struct.unpack_from("<B3sB3sII", mbr, 446 + index * 16) for index in range(4)]
    for boot, _, kind, _, start, sectors in entries:
        if boot == 0x80 and start and sectors and (start + sectors) * 512 <= path.stat().st_size:
            return kind, start, sectors
    raise ValueError(f"{path}: expected a bootable primary partition")


def dos_blaster_startup(original):
    lines = original.rstrip(b"\r\n\x1a").splitlines()
    lines = [line for line in lines if not re.match(rb"\s*@?SET\s+BLASTER\s*=", line, re.I)]
    position = 1 if lines and re.fullmatch(rb"\s*@?ECHO\s+OFF\s*", lines[0], re.I) else 0
    lines.insert(position, BLASTER)
    return b"\r\n".join(lines) + b"\r\n"


def fat_write(exhibit, image, media, folder, bbs_tools=None, sound_only=False):
    kind, start, _ = partition(image, media["drive"])
    if start and kind not in FAT_TYPES:
        raise ValueError(f"{exhibit}: expected a FAT partition")
    volume = f"{image}@@{start * 512}" if start else str(image)
    # The supplied Windows 98 partition has a FAT shorter than its BPB claims.
    env = {**os.environ, "MTOOLS_SKIP_CHECK": "1"} if exhibit == "win98se" else os.environ

    def fat(command, *args):
        return subprocess.run([command, "-i", volume, *args], check=True, capture_output=True, env=env).stdout

    def put(source, target):
        os.utime(source, (946684800, 946684800))
        subprocess.run(["mcopy", "-om", "-i", volume, source, "::" + target], check=True, env=env)
        if fat("mtype", "::" + target) != source.read_bytes():
            raise ValueError(f"{exhibit}: failed to verify {target}")

    readme = folder / "README.TXT"
    if sound_only:
        name = "FDAUTO.BAT" if exhibit == "freedos" else "AUTOEXEC.BAT"
        startup = folder / name
        startup.write_bytes(dos_blaster_startup(fat("mtype", "::" + name)))
        put(startup, name)
        text = fat("mtype", "::README.TXT").rstrip(b"\r\n\x1a").splitlines()
        if SOUND_GUIDE not in text:
            text.append(SOUND_GUIDE)
        if len(text) > 22 or any(len(line) >= 80 for line in text):
            raise ValueError(f"{exhibit}: quick-start guide exceeds its display budget")
        readme.write_bytes(b"\r\n".join(text) + b"\r\n")
        put(readme, readme.name)
        return
    readme.write_bytes(guide(exhibit, bbs=bool(bbs_tools)))
    for target in FAT_FILES.get(exhibit, ("README.TXT",)):
        put(readme, target)
    if exhibit not in DOS:
        return

    if bbs_tools:
        if exhibit == "freedos":
            config_name = "FDCONFIG.SYS"
            country = rb"!COUNTRY=044,437,C:\FREEDOS\BIN\COUNTRY.SYS"
        else:
            config_name = "CONFIG.SYS"
            country = rb"COUNTRY=044,437,C:\DOS\COUNTRY.SYS"
        config = fat("mtype", "::" + config_name).splitlines()
        config = [line for line in config if not re.match(rb"\s*!?COUNTRY\s*=", line, re.I)]
        if not any(re.match(rb"\s*!?FILES\s*=", line, re.I) for line in config):
            config.append(b"FILES=30")
        config_file = folder / config_name
        config_file.write_bytes(b"\r\n".join([country, *config]) + b"\r\n")
        put(config_file, config_name)
        fat("mmd", "::BBS")
        for path in bbs_tools:
            put(path, f"BBS/{path.name}")
        batch = folder / "BBS.BAT"
        batch.write_bytes(
            b"@ECHO OFF\r\nIF NOT EXIST C:\\TER500\\TERMINAT.EXE GOTO MISSING\r\n"
            b"C:\r\nCD \\TER500\r\nC:\\BBS\\SLOWDOWN /MHZ8088:20 TERMINAT.EXE\r\n"
            b"GOTO END\r\n:MISSING\r\nECHO Install Terminate to C:\\TER500 from the Software library.\r\n:END\r\n"
        )
        put(batch, batch.name)

    name = "FDAUTO.BAT" if exhibit == "freedos" else "AUTOEXEC.BAT"
    if exhibit in {"pcdos-100", "pcdos-200", "msdos-4-beta"}:
        initial = {"pcdos-100": b"", "pcdos-200": b"ECHO OFF\r\nCLS\r\n",
                   "msdos-4-beta": b"ECHO OFF\r\nPROMPT $P$G\r\nPATH A:\\BIN;A:\\\r\nCLS\r\n"}[exhibit]
        updated = initial + b"TYPE README.TXT\r\n"
    else:
        original = fat("mtype", "::" + name).rstrip(b"\r\n\x1a") + b"\r\n"
        managed = b"REM Infinite PC quick start\r\nCLS\r\nTYPE C:\\README.TXT\r\n"
        updated = original.removesuffix(managed) + managed
        if exhibit in DOS_SB16:
            updated = dos_blaster_startup(updated)
    startup = folder / name
    startup.write_bytes(updated)
    put(startup, name)


def native_write(exhibit, image, media, folder):
    kind, start, sectors = partition(image, media["drive"])
    if exhibit in LINUX_FILES:
        number, guest_file = LINUX_FILES[exhibit]
        table = json.loads(subprocess.check_output(["sfdisk", "--json", image]))["partitiontable"]
        node = next(entry for entry in table["partitions"] if entry["node"] == f"{image}{number}")
        kind, start, sectors = int(node["type"], 16), node["start"], node["size"]
    if (kind not in {7, 0x83} or not start or not sectors or
            (start + sectors) * 512 > image.stat().st_size):
        raise ValueError(f"{exhibit}: unexpected guest partition")

    volume = folder / "volume.img"
    subprocess.run([
        "dd", f"if={image}", f"of={volume}", "bs=1M", "iflag=skip_bytes,count_bytes",
        f"skip={start * 512}", f"count={sectors * 512}", "conv=sparse", "status=none",
    ], check=True)
    readme = folder / "README.TXT"
    content = guide(exhibit)
    if exhibit in LINUX_FILES:
        content = content.replace(b"\r\n", b"\n")
        readme.write_bytes(content)
        current = subprocess.run(["debugfs", "-R", f"cat {guest_file}", volume],
                                 check=True, capture_output=True).stdout
        if current != content:
            if current:
                subprocess.run(["debugfs", "-w", "-R", f"rm {guest_file}", volume], check=True, capture_output=True)
            subprocess.run(["debugfs", "-w", "-R", f"write README.TXT {guest_file}", volume],
                           cwd=folder, check=True, capture_output=True)
        verified = subprocess.run(["debugfs", "-R", f"cat {guest_file}", volume],
                                  check=True, capture_output=True).stdout
    else:
        guest_file = NTFS_FILES[exhibit]
        readme.write_bytes(content)
        os.utime(readme, (946684800, 946684800))
        subprocess.run(["ntfscp", "-t", volume, readme, guest_file], check=True)
        verified = subprocess.check_output(["ntfscat", volume, guest_file])
    if verified != content or volume.stat().st_size != sectors * 512:
        raise ValueError(f"{exhibit}: failed to verify {guest_file}")
    subprocess.run([
        "dd", f"if={volume}", f"of={image}", "bs=1M", "oflag=seek_bytes",
        f"seek={start * 512}", "conv=notrunc", "status=none",
    ], check=True)


def prepare(source, output, exhibits, slowdown=None, sound_only=False):
    source, output = source.resolve(), output.resolve()
    if source == output or source in output.parents:
        raise ValueError("Choose a staging media directory outside the source tree")
    output.mkdir(exist_ok=False, parents=True)
    index = json.loads((source / "index.json").read_text())
    objects = output / "objects"
    objects.mkdir()
    for path in (source / "objects").iterdir():
        if path.is_file():
            os.link(path, objects / path.name)

    for exhibit in exhibits:
        entries = index[exhibit]
        suffix = " (with Sound Blaster)" if sound_only else " (with BBS guide)" if slowdown else " (with quick start)"
        if not sound_only:
            entries[:] = [entry for entry in entries if not entry["name"].endswith(suffix)]
        drive = "fda" if exhibit in FLOPPY_ONLY else "hda"
        position = next(i for i, entry in enumerate(entries) if entry["drive"] == drive)
        entry = entries[position]
        original = source / "objects" / Path(entry["url"]).name
        with tempfile.TemporaryDirectory(dir=output) as temporary:
            folder = Path(temporary)
            image = folder / "disk.img"
            subprocess.run(["cp", "--reflink=auto", "--sparse=always", original, image], check=True)
            if exhibit in LINUX_FILES or exhibit in NTFS_FILES:
                native_write(exhibit, image, entry, folder)
            else:
                bbs_tools = []
                if slowdown:
                    if entry.get("network") != "mtcp":
                        raise ValueError(f"{exhibit}: the BBS guide requires the mTCP master")
                    with ZipFile(slowdown) as archive:
                        for member in ("BIN/SLOWDOWN.COM", "DOC/SLOWDOWN/SLOWDOWN.DOC"):
                            tool = folder / Path(member).name
                            tool.write_bytes(archive.read(member))
                            bbs_tools.append(tool)
                fat_write(exhibit, image, entry, folder, bbs_tools, sound_only)
            digest = checksum(image)
            name = digest + ".img"
            target = objects / name
            if not target.exists():
                os.replace(image, target)
        updated = {**entry, "name": entry["name"].removesuffix(" (with quick start)").removesuffix(suffix) + suffix,
                   "url": f"/media/objects/{name}", "sha256": digest}
        entries[position:position] = [updated] if updated["sha256"] != entry["sha256"] else []
        print(f"{exhibit}: {name}", flush=True)
    (output / "index.json").write_text(json.dumps(index, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the existing media index and objects")
    parser.add_argument("output", type=Path, help="New staging directory on the same filesystem as source")
    supported = sorted(DOS.keys() | FAT_FILES.keys() | NTFS_FILES.keys() | LINUX_FILES.keys())
    parser.add_argument("exhibit", nargs="*", help="Exhibit IDs. Omit to prepare all supported guests.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--bbs-slowdown", type=Path, help="Pinned FreeDOS SLOWDOWN package for the BBS guide")
    mode.add_argument("--dos-sound-blaster", action="store_true",
                      help="Configure the v86 Sound Blaster on existing installed DOS disks")
    args = parser.parse_args()
    if invalid := set(args.exhibit) - set(supported):
        parser.error(f"unsupported exhibit(s): {', '.join(sorted(invalid))}")
    if args.bbs_slowdown and (not args.exhibit
            or set(args.exhibit) - {"msdos-330", "msdos-622", "freedos"}
            or checksum(args.bbs_slowdown) != "48d169b2ccde74a272502a4772b93b5a51872c298d63bbc749a6f2ed835d129f"):
        parser.error("Use the pinned SLOWDOWN archive with the networked DOS exhibits")
    if args.dos_sound_blaster and set(args.exhibit) - DOS_SB16:
        parser.error("Sound Blaster setup requires an installed v86 DOS exhibit")
    defaults = sorted(DOS_SB16) if args.dos_sound_blaster else supported
    prepare(args.source, args.output, list(dict.fromkeys(args.exhibit)) or defaults, args.bbs_slowdown, args.dos_sound_blaster)


if __name__ == "__main__":
    main()
