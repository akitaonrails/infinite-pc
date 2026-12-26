#!/usr/bin/env python3
"""Prepare firmware and private media without changing any source image."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile, is_zipfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".infinite-pc" / "downloads"
BIOS = "https://raw.githubusercontent.com/copy/v86/3d290f2/bios/"
MSDOS = "https://raw.githubusercontent.com/microsoft/MS-DOS/2d04cacc5322951f187bb17e017c12920ac8ebe2/"
SOURCES = {
    "DRDOS1_IMD.img": (MSDOS + "v4.0-ozzie/bin/DRDOS1_IMD.img",
                       "dfed217ca17b0003ec0cb72cdc0d68a6ec0aad6798ba0e46c38979c64dd95e73"),
    "DRDOS2_IMD.img": (MSDOS + "v4.0-ozzie/bin/DRDOS2_IMD.img",
                       "b9fc8b511f3713e780f6bae49119b4417d46c70ecea63803c56671998db37b31"),
    "seabios.bin": (BIOS + "seabios.bin", "73e3f359102e3a9982c35fce98eb7cd08f18303ac7f1ba6ebfbe6cdc1c244d98"),
    "vgabios.bin": (BIOS + "vgabios.bin", "a4bc0d80cc3ca028c73dafa8fee396b8d054ce87ebd8abfbd31b06b437607880"),
}
FREEDOS_PACKAGES = "https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/"
LIBRARY_TOOLS = {
    "edit": ("base", "EDIT.EXE", "6fc7bb68283f22387d0d5f310bf0cfc40af37324ad6bea7a574b57287bbb9841"),
    "unzip": ("archiver", "UNZIP.EXE", "da3960cf77a30b02d182b9a1fdf6ac1ded331834ca60fb10810edcae084c3628"),
    "zip": ("archiver", "ZIP.EXE", "d5d313b1a2bb33432e9b8aed8628d84a5ec29f23db0cd1e9320197db3804f762"),
}
CATALOG = {item["id"]: item for item in json.loads((ROOT / "src/catalog.json").read_text())}


def checksum(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def atomic_write(path, write):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            write(handle)
            handle.close()
            temporary.chmod(0o644)
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def download(name, url, digest, cache=CACHE):
    path = cache / name
    if path.is_file() and checksum(path) == digest:
        return path

    cache.mkdir(parents=True, exist_ok=True)
    partial = cache / f".{name}.part"

    def receive(offset):
        headers = {"User-Agent": "InfinitePC/0.1"}
        if offset:
            headers["Range"] = f"bytes={offset}-"
        with urlopen(Request(url, headers=headers), timeout=60) as source:
            append = offset and source.status == 206
            if append and not source.headers.get("Content-Range", "").startswith(f"bytes {offset}-"):
                raise ValueError(f"{name}: invalid resume range")
            with partial.open("ab" if append else "wb") as output:
                shutil.copyfileobj(source, output)

    with (cache / f".{name}.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if path.is_file() and checksum(path) == digest:
            return path
        offset = partial.stat().st_size if partial.exists() else 0
        try:
            receive(offset)
        except HTTPError as error:
            if not offset or error.code != 416:
                raise
            if checksum(partial) != digest:
                receive(0)
        if checksum(partial) != digest:
            partial.unlink()
            raise ValueError(f"Checksum mismatch for {name}")
        partial.replace(path)
        return path


def copy_zip_member(archive, item, output):
    if item.compress_type in {1, 6}:
        # PKZIP's Shrink and Implode methods predate the formats supported by zipfile.
        subprocess.run(["unzip", "-p", archive.filename, item.filename], stdout=output, check=True)
    else:
        with archive.open(item) as stream:
            shutil.copyfileobj(stream, output)


def replace_media_text(content, change, filename):
    text = content.decode("ascii")
    if not change["from"] or change["from"] not in text:
        raise ValueError(f"{filename}: expected original configuration text")
    return text.replace(change["from"], change["to"]).encode("ascii")


DOS_NAME = r"[A-Z0-9_!#$%&'()@^`{}~-]{1,8}(\.[A-Z0-9_!#$%&'()@^`{}~-]{1,3})?"


def floppy_archive_members(archive, directory, exclude):
    prefix = f"{directory}/" if directory else ""
    members = []
    for item in archive.infolist():
        if item.filename in exclude:
            continue
        if prefix and (not item.filename.startswith(prefix) or item.filename == prefix):
            continue
        name = item.filename.removeprefix(prefix).upper()
        if not re.fullmatch(DOS_NAME, name):
            raise ValueError(f"{item.filename}: expected a DOS 8.3 filename directly inside the floppy directory")
        members.append((item, name))
    if not members:
        raise ValueError("The archive contains no files for this floppy")
    return members


def unpack_archive(source, output):
    if not is_zipfile(source):
        subprocess.run(["7z", "x", "-y", f"-o{output}", "--", source], stdout=subprocess.DEVNULL, check=True)
        return
    with ZipFile(source) as archive:
        for item in archive.infolist():
            target = output / item.filename
            if not target.resolve().is_relative_to(output.resolve()):
                raise ValueError(f"{item.filename}: unsafe archive path")
            if item.is_dir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream:
                copy_zip_member(archive, item, stream)


def extract_archive(source, tree, spec, scratch):
    """Unpack a ZIP or self-extracting archive into a CD tree, starting at an optional directory."""
    unpacked = scratch / "unpacked"
    if spec.get("nested") is True:
        # A game split into self-extracting volumes, packed again as one download.
        volumes = scratch / "volumes"
        unpack_archive(source, volumes)
        for volume in sorted(volumes.iterdir()):
            unpack_archive(volume, unpacked)
    else:
        unpack_archive(source, unpacked)
    root = unpacked / spec.get("directory", "")
    if not root.resolve().is_relative_to(unpacked.resolve()) or not root.is_dir():
        raise ValueError(f"{spec['directory']}: missing archive directory")
    exclude = set(spec.get("exclude", []))
    rename = spec.get("rename", {})
    joliet = spec.get("joliet") is True
    for item in sorted(root.rglob("*")):
        name = item.relative_to(root).as_posix()
        if name in exclude:
            continue
        name = rename.get(name, name)
        if item.is_symlink():
            raise ValueError(f"{name}: links are not supported on this CD")
        guest_name = name if joliet else name.upper()
        if not joliet and any(not re.fullmatch(DOS_NAME, part) for part in guest_name.split("/")):
            raise ValueError(f"{name}: expected DOS 8.3 names")
        target = tree / guest_name
        if item.is_dir():
            target.mkdir(parents=True, exist_ok=True)
        elif target.exists():
            raise ValueError(f"{name}: duplicate guest filename")
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(item, target)
    for name, lines in spec.get("textFiles", {}).items():
        if not re.fullmatch(f"{DOS_NAME}(/{DOS_NAME})*", name):
            raise ValueError(f"{name}: expected a DOS 8.3 path")
        (tree / name).write_bytes("".join(f"{line}\r\n" for line in lines).encode("ascii"))


def write_launcher(tree, play):
    """Add PLAY.BAT, which copies a DOS game to C: once and starts it there."""
    directory, command = play["directory"].upper(), play["command"].upper()
    program = command.split()[0]
    if not re.fullmatch(DOS_NAME, directory) or not re.fullmatch(DOS_NAME, program):
        raise ValueError("The launcher needs a DOS directory and command")
    if not (tree / program).is_file():
        raise ValueError(f"{command}: missing game program")
    call = "CALL " if program.endswith(".BAT") else ""
    lines = ["@ECHO OFF", f"IF EXIST C:\\{directory}\\{program} GOTO RUN",
             f"ECHO Copying the game to C:\\{directory}", f"MD C:\\{directory}",
             f"XCOPY *.* C:\\{directory} /S", ":RUN", "C:", f"CD \\{directory}", f"{call}{command}", ""]
    with (tree / "PLAY.BAT").open("xb") as output:
        output.write("\r\n".join(lines).encode("ascii"))


def add_media(root, source, label, drive):
    size = source.stat().st_size
    if not size or size % (2048 if drive == "cdrom" else 512):
        raise ValueError(f"{source}: expected a raw sector-aligned image")
    suffixes = {"hda": ".img", "fda": ".img", "fdb": ".img", "cdrom": ".iso"}
    digest = checksum(source)
    name = digest + suffixes[drive]
    target = root / "objects" / name
    if not target.exists() or checksum(target) != digest:
        atomic_write(target, lambda handle: copy_sparse(source, handle))
        if checksum(target) != digest:
            target.unlink()
            raise ValueError(f"{source} changed during import")
    return {"name": label, "drive": drive, "url": f"/media/objects/{name}", "size": size, "sha256": digest}


def copy_sparse(source, output):
    with source.open("rb") as handle:
        while chunk := handle.read(1024 * 1024):
            if chunk.count(0) == len(chunk):
                output.seek(len(chunk), os.SEEK_CUR)
            else:
                output.write(chunk)
    output.truncate()


def prepare_firmware(runtime, cache):
    for name in ("seabios.bin", "vgabios.bin"):
        source = download(name, *SOURCES[name], cache=cache)
        atomic_write(runtime / name, lambda handle: handle.write(source.read_bytes()))


def defaults(media, runtime, cache, *, include_blank=True):
    if runtime is not None:
        prepare_firmware(runtime, cache)
    blank = {}
    sizes = {item["disk"] for item in CATALOG.values()} | {64, 128, 256, 512, 1024, 2048, 4096}
    for size in sizes if include_blank else ():
        if not size:
            continue
        length = (size * 1024 * 1024 // (16 * 63 * 512)) * (16 * 63 * 512)
        name = f"blank-{length}.img"
        path = media / "objects" / name
        if not path.exists() or path.stat().st_size != length:
            atomic_write(path, lambda handle: handle.truncate(length))
        blank[str(size)] = {"name": f"Blank {size} MiB IDE disk", "url": f"/media/objects/{name}",
                             "size": length, "sha256": name, "drive": "hda"}
    dos = []
    for number in (1, 2):
        name = f"DRDOS{number}_IMD.img"
        disk = download(name, *SOURCES[name], cache=cache)
        dos.append(add_media(media, disk, f"Multitasking DOS disk {number}", "fda"))
    return {"msdos-4-beta": dos, "library": [], "blank": blank}


def decode_pcjs_floppy(source, destination):
    image = json.loads(source.read_bytes())
    info, cylinders = image["imageInfo"], image["diskData"]
    track_size = info["trackDefault"]
    if info.get("type") != "CHS" or info["sectorDefault"] != 512 or len(cylinders) != info["cylinders"]:
        raise ValueError(f"{source}: expected a standard CHS floppy")
    with destination.open("wb") as output:
        for cylinder_number, cylinder in enumerate(cylinders):
            if len(cylinder) != info["heads"]:
                raise ValueError(f"{source}: nonstandard cylinder layout")
            for head_number, track in enumerate(cylinder):
                if len(track) != track_size:
                    raise ValueError(f"{source}: nonstandard track layout")
                for sector_number, sector in enumerate(track, start=1):
                    if set(sector) - {"c", "h", "s", "l", "d", "f", "o"} or (
                        sector["c"], sector["h"], sector["s"], sector["l"]
                    ) != (cylinder_number, head_number, sector_number, 512):
                        raise ValueError(f"{source}: nonstandard sector layout")
                    words = sector["d"]
                    if len(words) > 128:
                        raise ValueError(f"{source}: oversized sector")
                    words = words + [words[-1] if words else 0] * (128 - len(words))
                    output.write(struct.pack("<128I", *(word & 0xFFFFFFFF for word in words)))
        if output.tell() != info["diskSize"]:
            raise ValueError(f"{source}: disk size mismatch")


def decode_raw_cd(source, destination):
    """Keep the 2048 data bytes of each sector in a raw Mode 1 or Mode 2 Form 1 CD."""
    sync = b"\x00" + b"\xff" * 10 + b"\x00"
    data_offsets = {1: 16, 2: 24}
    size = source.stat().st_size
    with source.open("rb") as image:
        for stride in (2448, 2352):
            image.seek(16 * stride)
            descriptor = image.read(stride)
            if len(descriptor) < stride:
                continue
            start = data_offsets.get(descriptor[15])
            if (size % stride == 0 and descriptor.startswith(sync) and start
                    and descriptor[start:start + 7] == b"\x01CD001\x01"):
                break
        else:
            raise ValueError(f"{source}: expected a raw data CD with an ISO 9660 descriptor")
        mode = descriptor[15]
        blocks = struct.unpack_from("<I", descriptor, start + 80)[0]
        if not 16 < blocks <= size // stride:
            raise ValueError(f"{source}: invalid ISO volume length")
        image.seek(0)
        with destination.open("wb") as output:
            for index in range(blocks):
                sector = image.read(stride)
                if not sector.startswith(sync) or sector[15] != mode:
                    raise ValueError(f"{source}: sector {index} is not Mode {mode} data")
                output.write(sector[start:start + 2048])


def grow_fat_disk(source, destination, size_mib):
    """Grow a single primary DOS FAT volume without changing its cluster chains."""
    sector = 512
    track = 63
    cylinder = 16 * track
    size = (size_mib * 1024 * 1024 // (cylinder * sector)) * cylinder
    total = size - track
    with source.open("rb") as image:
        mbr = bytearray(image.read(track * sector))
        boot = bytearray(image.read(sector))
        start, partition_total = struct.unpack_from("<II", mbr, 454)
        short_total = struct.unpack_from("<H", boot, 19)[0]
        old_total = short_total or struct.unpack_from("<I", boot, 32)[0]
        bytes_per_sector, cluster, reserved, copies, root_entries = struct.unpack_from("<HBHBH", boot, 11)
        old_fat, sectors, heads = struct.unpack_from("<HHH", boot, 22)
        if (mbr[446] != 0x80 or mbr[450] not in {1, 4, 6, 14} or any(mbr[462:510])
                or start != track or (sectors, heads) != (track, 16)
                or mbr[510:512] != b"\x55\xaa" or boot[510:512] != b"\x55\xaa"
                or bytes_per_sector != sector or cluster not in {4, 8, 16} or reserved != 1
                or copies != 2 or not 0 < old_total <= partition_total < total or size > 1024 * cylinder
                or not root_entries or not old_fat or source.stat().st_size < (track + old_total) * sector):
            raise ValueError("Expected one active FAT12 or FAT16 partition on a 16-head DOS disk")

        root_sectors = (root_entries * 32 + sector - 1) // sector
        old_clusters = (old_total - reserved - copies * old_fat - root_sectors) // cluster
        bits = 12 if mbr[450] == 1 else 16
        fat_sectors = ((total // cluster + 2) * bits + sector * 8 - 1) // (sector * 8)
        new_clusters = (total - reserved - copies * fat_sectors - root_sectors) // cluster
        if not (0 < old_clusters < new_clusters < (4085 if bits == 12 else 65525)):
            raise ValueError("The resized volume must fit its FAT format and cluster size")
        if (bits == 16 and old_clusters < 4085) or (old_clusters + 2) * bits > old_fat * sector * 8:
            raise ValueError("The original FAT is too short for its filesystem")

        # The root directory and data move together. DOS boot files retain their directory
        # entries, cluster numbers and order.
        end_cylinder = size // cylinder - 1
        if mbr[450] in {4, 6}:
            mbr[450] = 4 if total <= 0xFFFF else 6
        mbr[451:454] = bytes((15, 63 | ((end_cylinder >> 2) & 0xC0), end_cylinder & 0xFF))
        struct.pack_into("<I", mbr, 458, total)
        struct.pack_into("<H", boot, 19, total if total <= 0xFFFF else 0)
        struct.pack_into("<H", boot, 22, fat_sectors)
        if total > 0xFFFF:
            struct.pack_into("<I", boot, 32, total)
        with destination.open("wb") as output:
            output.write(mbr)
            output.write(boot)
            for _ in range(copies):
                fat = image.read(old_fat * sector)
                fat_bytes = ((old_clusters + 2) * bits + 7) // 8
                output.write(fat[:fat_bytes].ljust(fat_sectors * sector, b"\0"))
            remaining = (old_total - reserved - copies * old_fat) * sector
            while remaining:
                chunk = image.read(min(remaining, 1024 * 1024))
                if not chunk:
                    raise ValueError("The source partition ended during the copy")
                output.write(chunk)
                remaining -= len(chunk)
            output.truncate(size * sector)


def external_entry(media, exhibit, spec, base, cache):
    if not isinstance(spec, dict) or spec.get("drive") not in {"hda", "fda", "fdb", "cdrom"}:
        raise ValueError(f"{exhibit}: specify hda, fda, fdb or cdrom")
    if "file" in spec:
        source = base / spec["file"]
    else:
        url = spec["url"]
        digest = spec["sha256"].lower()
        if not url.startswith("https://") or len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
            raise ValueError(f"{exhibit}: a direct HTTPS URL and SHA-256 are required")
        if "winworldpc.com/" in url.lower():
            raise ValueError("Save the selected WinWorld archive using its release page, then point to the extracted image")
        source = download(digest, url, digest, cache=cache)
    if spec.get("sha256") and checksum(source) != spec["sha256"].lower():
        raise ValueError(f"{source}: checksum mismatch")
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        if "member" in spec:
            extracted = scratch / "member"
            member = spec["member"]
            if not isinstance(member, str) or member.startswith(("-", "@")):
                raise ValueError(f"{exhibit}: invalid archive member")
            with extracted.open("wb") as data:
                if spec.get("archive") == "deb":
                    package = scratch / "package.tar.xz"
                    with package.open("wb") as stream:
                        subprocess.run(["ar", "p", source, "data.tar.xz"], stdout=stream, check=True)
                    subprocess.run(["tar", "-xOf", package, "--", member], stdout=data, check=True)
                elif source.suffix.lower() == ".zip" or spec.get("archive") == "zip":
                    with ZipFile(source) as archive, archive.open(member) as stream:
                        shutil.copyfileobj(stream, data)
                else:
                    subprocess.run(["7z", "x", "-so", "-spd", "--", source, member], stdout=data, check=True)
            source = extracted
        if spec.get("format") in {"mode1-cd", "raw-cd"}:
            if spec["drive"] != "cdrom":
                raise ValueError("Raw CD conversion expects a CD-ROM entry")
            converted = scratch / "decoded.iso"
            decode_raw_cd(source, converted)
            source = converted
        if spec.get("wrap") in {"iso", "iso-zip", "iso-archive", "iso-fat", "iso-members"}:
            if spec["drive"] != "cdrom":
                raise ValueError("ISO wrapping requires a CD-ROM entry")
            tree = scratch / "content"
            tree.mkdir()
            joliet = spec.get("joliet") is True
            if spec["wrap"] == "iso-zip":
                with ZipFile(source) as archive:
                    for item in archive.infolist():
                        filename = item.filename if joliet else item.filename.upper()
                        parts = filename.rstrip("/").split("/")
                        pattern = r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}" if joliet else r"[A-Z0-9_][A-Z0-9_-]{0,7}(\.[A-Z0-9_-]{1,3})?"
                        if any(not re.fullmatch(pattern, part) for part in parts):
                            raise ValueError(f"{item.filename}: unsupported file or directory name for this CD")
                        target = tree.joinpath(*parts)
                        if item.is_dir():
                            target.mkdir(parents=True, exist_ok=True)
                        else:
                            target.parent.mkdir(parents=True, exist_ok=True)
                            with target.open("xb") as output:
                                copy_zip_member(archive, item, output)
            elif spec["wrap"] == "iso-archive":
                extract_archive(source, tree, spec, scratch)
            elif spec["wrap"] == "iso-fat":
                subprocess.run(["mcopy", "-s", "-i", source, "::*", tree], check=True)
            elif spec["wrap"] == "iso-members":
                for name in spec["members"]:
                    if not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_-]{0,7}\.[A-Za-z0-9_-]{1,3}", name):
                        raise ValueError(f"{name}: expected a single DOS 8.3 archive member")
                    with (tree / name.upper()).open("xb") as output:
                        subprocess.run(["7z", "x", "-so", "-spd", "--", source, name], stdout=output, check=True)
                    if not (tree / name.upper()).stat().st_size:
                        raise ValueError(f"{name}: missing archive member")
            else:
                name = Path(spec["filename"]).name
                if not name or name in {".", ".."}:
                    raise ValueError("Choose a guest-visible filename")
                shutil.copyfile(source, tree / name)
            if spec.get("play"):
                write_launcher(tree, spec["play"])
            wrapped = scratch / "media.iso"
            names = ["-J", "-iso-level", "3"] if joliet else ["-iso-level", "1", "-relaxed-filenames"]
            subprocess.run(["xorriso", "-as", "mkisofs", *names,
                            "--modification-date=2000010100000000", "--set_all_file_dates", "2000010100000000",
                            "-o", wrapped, tree], check=True)
            source = wrapped
        if spec.get("wrap") in {"floppy-1440k-zip", "floppy-360k-zip"}:
            if spec["drive"] not in {"fda", "fdb"}:
                raise ValueError("Floppy wrapping requires a floppy drive entry")
            files = scratch / "files"
            files.mkdir()
            exclude = set(spec.get("exclude", []))
            with ZipFile(source) as archive:
                for item, name in floppy_archive_members(archive, spec.get("directory"), exclude):
                    staged = files / name
                    with staged.open("xb") as output:
                        config = spec.get("replaceText", {}).get(item.filename)
                        if config:
                            output.write(replace_media_text(archive.read(item), config, item.filename))
                        else:
                            copy_zip_member(archive, item, output)
                    os.utime(staged, (567993600, 567993600))
            wrapped = scratch / "software.img"
            with wrapped.open("wb") as floppy:
                floppy.truncate((360 if spec["wrap"] == "floppy-360k-zip" else 1440) * 1024)
            subprocess.run(["mkfs.fat", "--invariant", "-F", "12", wrapped], check=True)
            subprocess.run(["mcopy", "-m", "-i", wrapped, *sorted(files.iterdir()), "::"], check=True)
            source = wrapped
        if spec.get("wrap") == "floppy-360k":
            if spec["drive"] not in {"fda", "fdb"}:
                raise ValueError("Floppy wrapping requires a floppy drive entry")
            filename = spec["filename"]
            parts = filename.split(".")
            if (len(parts) != 2 or not 1 <= len(parts[0]) <= 8 or not 1 <= len(parts[1]) <= 3
                    or not all(part.isascii() and part.isalnum() for part in parts)):
                raise ValueError("Choose a DOS 8.3 filename")
            staged = scratch / filename.upper()
            shutil.copyfile(source, staged)
            os.utime(staged, (567993600, 567993600))
            wrapped = scratch / "software.img"
            with wrapped.open("wb") as floppy:
                floppy.truncate(360 * 1024)
            subprocess.run(["mkfs.fat", "--invariant", "-F", "12", wrapped], check=True)
            subprocess.run(["mcopy", "-m", "-i", wrapped, staged, "::"], check=True)
            source = wrapped
        if "excludeCDPaths" in spec:
            paths = spec["excludeCDPaths"]
            if (spec["drive"] != "cdrom" or not isinstance(paths, list) or not paths
                    or any(not isinstance(path, str) or not path.startswith("/")
                           or any(part in {"", ".", ".."} for part in path[1:].split("/")) for path in paths)):
                raise ValueError("CD exclusions must be absolute paths within an ISO image")
            filtered = scratch / "filtered.iso"
            subprocess.run([
                "xorriso", "-abort_on", "SORRY", "-indev", source, "-outdev", filtered,
                "-volume_date", "uuid", "2000010100000000", "-rm", *paths, "--", "-commit", "-end",
            ], check=True)
            source = filtered
        if spec.get("format") == "pcjs":
            if spec["drive"] not in {"fda", "fdb"}:
                raise ValueError("PCjs conversion expects a floppy entry")
            converted = scratch / "floppy.img"
            decode_pcjs_floppy(source, converted)
            for name, change in spec.get("replaceText", {}).items():
                if not re.fullmatch(r"[A-Z0-9_]{1,8}(\.[A-Z0-9_]{1,3})?", name):
                    raise ValueError(f"{name}: expected a DOS 8.3 filename")
                staged = scratch / name
                subprocess.run(["mcopy", "-i", converted, f"::{name}", staged], check=True)
                staged.write_bytes(replace_media_text(staged.read_bytes(), change, name))
                os.utime(staged, (567993600, 567993600))
                subprocess.run(["mcopy", "-m", "-o", "-i", converted, staged, "::"], check=True)
            if "autoexec" in spec:
                batch = scratch / "AUTOEXEC.BAT"
                batch.write_bytes((spec["autoexec"] + "\r\n").encode("ascii"))
                os.utime(batch, (567993600, 567993600))
                subprocess.run(["mcopy", "-m", "-i", converted, batch, "::"], check=True)
            source = converted
        if spec.get("format") == "load-dskf":
            if spec["drive"] not in {"fda", "fdb"}:
                raise ValueError("LOADDSKF conversion expects a floppy entry")
            data = source.read_bytes()
            geometry = 1440 * 1024
            if len(data) != geometry + 41 or data[:2] != b"\xaa\x59" or struct.unpack_from("<H", data, 38)[0] != 41:
                raise ValueError(f"{source}: expected an uncompressed 1.44 MB LOADDSKF image")
            source = scratch / "floppy.img"
            source.write_bytes(data[41:])
        if spec.get("wrap") == "floppy-1440k":
            if spec["drive"] not in {"fda", "fdb"} or source.stat().st_size != 360 * 1024:
                raise ValueError("Expected a 360 KiB data floppy for this FAT12 conversion")
            files = scratch / "files"
            files.mkdir()
            subprocess.run(["mcopy", "-spm", "-i", source, "::*", files], check=True)
            wrapped = scratch / "floppy.img"
            with wrapped.open("wb") as floppy:
                floppy.truncate(1440 * 1024)
            subprocess.run(["mkfs.fat", "--invariant", "-F", "12", wrapped], check=True)
            subprocess.run(["mcopy", "-spm", "-i", wrapped, *sorted(files.iterdir()), "::"], check=True)
            source = wrapped
        if "growFatMiB" in spec:
            if spec["drive"] != "hda" or type(spec["growFatMiB"]) is not int:
                raise ValueError("growFatMiB requires an IDE disk and an integer size")
            converted = scratch / "expanded.img"
            grow_fat_disk(source, converted, spec["growFatMiB"])
            source = converted
        if spec["drive"] == "hda" and spec.get("format", "raw") != "raw":
            converted = scratch / "disk.img"
            subprocess.run(["qemu-img", "convert", "-f", spec["format"], "-O", "raw", source, converted], check=True)
            source = converted
        entry = add_media(media, source, spec["name"], spec["drive"])
        if spec.get("dosDevices") is True and spec["drive"] == "hda":
            entry["dosDevices"] = True
        if "network" in spec:
            if spec["drive"] != "hda" or spec["network"] not in {"dhcp", "mtcp"}:
                raise ValueError("A guest network configuration requires an IDE disk and a supported mode")
            entry["network"] = spec["network"]
        if "readChunkSize" in spec:
            chunk = spec["readChunkSize"]
            if (type(chunk) is not int or chunk not in {8192, 262144}
                    or spec["drive"] != "hda" or entry["size"] % chunk):
                raise ValueError("Choose an aligned 8 KiB or 256 KiB hard disk read size")
            entry["readChunkSize"] = chunk
        if exhibit == "library":
            entry["software"] = spec["software"]
        if "installerSet" in spec:
            if (spec["drive"] != "fda" or not isinstance(spec["installerSet"], str)
                    or not re.fullmatch(r"[a-z0-9-]+", spec["installerSet"])):
                raise ValueError("installerSet requires a floppy and a lowercase set ID")
            entry["installerSet"] = spec["installerSet"]
        return entry


def prepare_workbench(media, cache, extra_directory):
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        disk = scratch / "saved-hd.img"
        # One FAT16 primary partition starting after the first 63-sector track.
        sectors = 260 * 16 * 63
        start = 63
        end_cylinder = 259
        mbr = bytearray(512)
        position = 446
        mbr[position + 1:position + 8] = bytes((1, 1, 0, 0x06, 15, 63 | (end_cylinder >> 2 & 0xC0), end_cylinder & 0xFF))
        struct.pack_into("<II", mbr, position + 8, start, sectors - start)
        mbr[510:] = b"\x55\xaa"
        with disk.open("wb") as output:
            output.write(mbr)
            output.truncate(sectors * 512)
        subprocess.run([
            "mkfs.fat", "--invariant", "-F", "16", "-g", "16/63", "-h", str(start),
            "--offset=63", "-n", "SAVED_HD", disk,
        ], check=True, stdout=subprocess.DEVNULL)
        saved = add_media(media, disk, "Saved HD", "hda")

        tree = scratch / "library"
        (tree / "TOOLS").mkdir(parents=True)
        (tree / "PACKAGES").mkdir()
        for tool, (group, executable, digest) in LIBRARY_TOOLS.items():
            package = download(f"fd14-{tool}.zip", f"{FREEDOS_PACKAGES}{group}/{tool}.zip",
                               digest, cache=cache)
            shutil.copyfile(package, tree / "PACKAGES" / (tool.upper() + ".ZIP"))
            with ZipFile(package) as release:
                (tree / "TOOLS" / executable).write_bytes(release.read("BIN/" + executable))
        if extra_directory:
            if not extra_directory.is_dir() or extra_directory.is_symlink() or any(
                path.is_symlink() or not (path.is_file() or path.is_dir()) for path in extra_directory.rglob("*")
            ):
                raise ValueError("The extra library directory must contain ordinary files without symlinks")
            shutil.copytree(extra_directory, tree / "EXTRAS")
        (tree / "README.TXT").write_bytes(
            b"Infinite PC Library CD\r\n\r\n"
            b"TOOLS contains FreeDOS Edit and the Info-ZIP tools.\r\n"
            b"PACKAGES contains the original FreeDOS release packages and source.\r\n"
            b"Copy files to your Saved HD to edit or install them.\r\n"
        )
        for path in [tree, *tree.rglob("*")]:
            os.utime(path, (1743811200, 1743811200))
        contents = scratch / "library.iso"
        subprocess.run([
            "xorriso", "-as", "mkisofs", "-quiet", "-iso-level", "1", "-J",
            "--modification-date=2025040500000000", "-V", "INFINITE_PC", "-o", contents, tree,
        ], check=True, env={**os.environ, "SOURCE_DATE_EPOCH": "1743811200"})
        return {"savedHD": saved, "libraryCD": add_media(media, contents, "Infinite PC Library CD", "cdrom")}



DOS_TOOL_FLOPPIES = {
    "xtree/106": ("XTREE", 1),
    "sidekick/1x": ("SIDEKICK", 1),
    "norton-commander/2x": ("NC", 1),
    "norton-utilities/40": ("NORTON4", 2),
    "pkzip/1x": ("PKZIP", 1),
    "norton-utilities/80": ("NORTON8", 4),
    "qemm/6x": ("QEMM", 1),
}
DOS_TOOL_PACKAGES = {
    "pkz204g.zip": ("https://sta.c64.org/dosprg/pkz204g.zip",
                    "4e5cc7255a953f839e349acb6a55aa5bb66bcdbda484eba4c93f6c9fd1682fd6"),
    "qedit3.zip": ("https://pub.agrarix.net/PC/UTILS/QEDIT3.ZIP",
                   "1e2739732affde2a644dbc7cd01d3f6d356158f92a2008f4a553999332d43f0a"),
}
DOS_GUIDES = {
    "msdos-330": r"""
Late-1980s tools for the MS-DOS 3.30 exhibit
-------------------------------------------
E:\NC\NC.EXE          Norton Commander 2.0, dual-pane file manager
E:\XTREE\XT.EXE       XTree 1.06, directory tree and file operations
E:\NORTON4\DISK1      Norton Utilities 4.00, file find and system info
E:\NORTON4\DISK2      Norton Utilities 4.00, integrator and quick unerase
E:\SIDEKICK            Borland Sidekick 1.56, notes and calculator
E:\PKZIP               PKZIP and PKUNZIP 1.10 (1990), plus their manuals

Try E:\NORTON4\DISK1\SI to inspect the PC, or E:\XTREE\XT to browse files.
To run Sidekick and save notes, copy its files to a writable directory:
    MD C:\SIDEKICK
    COPY E:\SIDEKICK\*.* C:\SIDEKICK
    C:
    CD \SIDEKICK
    SK
Use the matching floppy set in Software library if you need original
disk swaps or want to run a recovery tool from diskette.
""",
    "msdos-622": r"""
Early-1990s tools for the MS-DOS 6.22 exhibit
--------------------------------------------
E:\NC\NC.EXE             Norton Commander 2.0, dual-pane file manager
E:\XTREE\XT.EXE          XTree 1.06, directory tree and file operations
E:\QEDIT\Q.EXE           QEdit Advanced 3.0, text and batch file editor
E:\PKZIP\PKZIP.EXE       PKZIP 2.04g, ZIP archive creation
E:\PKZIP\PKUNZIP.EXE     PKUNZIP 2.04g, ZIP archive extraction
E:\NORTON8\DISK2\NDD.EXE Norton Disk Doctor 8.0
E:\NORTON8\DISK2\DISKEDIT.EXE  Norton Disk Editor 8.0
E:\NORTON8\DISK3\SYSINFO.EXE   Norton System Information 8.0
E:\QEMM                   QEMM-386 6.02 setup files

Examples from a writable drive:
    E:\QEDIT\Q C:\NOTES.TXT
    E:\PKZIP\PKZIP C:\NOTES.ZIP C:\NOTES.TXT
    E:\PKZIP\PKUNZIP -V C:\NOTES.ZIP

For a full Norton Utilities installation or QEMM setup, mount the
original diskettes in Software library and follow the installer.
""",
}


def prepare_dos_tools(media, cache, library):
    entries = {
        key: [entry for entry in library if entry.get("software") == key]
        for key in DOS_TOOL_FLOPPIES
    }
    for key, (_, count) in DOS_TOOL_FLOPPIES.items():
        if len(entries[key]) != count:
            raise ValueError(f"DOS tools require {count} staged floppy image(s) for {key}")

    packages = {name: download(name, url, digest, cache=cache)
                for name, (url, digest) in DOS_TOOL_PACKAGES.items()}
    discs = {}
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        for exhibit, guide in DOS_GUIDES.items():
            tree = scratch / exhibit
            tree.mkdir()
            for key, (folder, count) in DOS_TOOL_FLOPPIES.items():
                if (exhibit == "msdos-330" and folder in {"NORTON8", "QEMM"}
                        or exhibit == "msdos-622" and folder in {"NORTON4", "SIDEKICK", "PKZIP"}):
                    continue
                for number, entry in enumerate(entries[key], 1):
                    image = media / "objects" / (entry["sha256"] + ".img")
                    destination = tree / folder
                    if count > 1:
                        destination /= f"DISK{number}"
                    destination.mkdir(parents=True)
                    subprocess.run(["mcopy", "-s", "-i", image, "::*", destination], check=True)

            pkzip = tree / "PKZIP"
            if exhibit == "msdos-330":
                package = pkzip / "PKZ110.EXE"
            else:
                pkzip.mkdir()
                with ZipFile(packages["pkz204g.zip"]) as original:
                    package = Path(original.extract("PKZ204G.EXE", pkzip))
                with ZipFile(packages["qedit3.zip"]) as original:
                    original.extractall(tree / "QEDIT")
            # Info-ZIP can read the original Implode-compressed self-extractors.
            with ZipFile(package) as original:
                for name in original.namelist():
                    if not re.fullmatch(r"[A-Z0-9_]{1,8}\.[A-Z0-9_]{1,3}", name):
                        raise ValueError(f"Unexpected filename in {package.name}: {name}")
                    with (pkzip / name).open("wb") as output:
                        subprocess.run(["unzip", "-p", package, name], check=True, stdout=output)

            guide = guide.lstrip() + "\nThis CD is read-only. Save changes to C: or a data floppy.\n"
            (tree / "README.TXT").write_bytes(guide.replace("\n", "\r\n").encode("ascii"))
            (tree / "TOOLS.BAT").write_bytes(b"@echo off\r\ntype E:\\README.TXT | more\r\n")
            timestamp = 768268800  # 1994-05-07 UTC
            for path in [tree, *tree.rglob("*")]:
                os.utime(path, (timestamp, timestamp))
            image = scratch / f"{exhibit}.iso"
            subprocess.run([
                "xorriso", "-as", "mkisofs", "-quiet", "-iso-level", "1", "-r",
                "--modification-date=1994050700000000", "-V", f"DOS{exhibit[-3:]}_TOOLS", "-o", image, tree,
            ], check=True, env={**os.environ, "SOURCE_DATE_EPOCH": str(timestamp), "TZ": "UTC"})
            discs[exhibit] = add_media(media, image, f"{CATALOG[exhibit]['name']} Tools CD", "cdrom")
    return discs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--media", type=Path, default=ROOT / "public/media")
    parser.add_argument("--runtime", type=Path, default=ROOT / "public/runtime")
    parser.add_argument("--cache", type=Path, default=CACHE)
    parser.add_argument("--manifest", type=Path, action="append", default=[], help="Additional private media manifest (repeatable)")
    parser.add_argument("--update-index", action="store_true",
                        help="Import manifests into an existing index without rebuilding built-in media")
    parser.add_argument("--workbench", action="store_true", help="Build the shared FAT16 disk and Library CD")
    parser.add_argument("--dos-tools", action="store_true", help="Build tools CDs from the staged DOS floppy collection")
    parser.add_argument("--dos-tools-only", action="store_true", help="Add tools CDs to an existing media index")
    parser.add_argument("--library-dir", type=Path, help="Add an operator-curated directory to the Library CD")
    parser.add_argument("--builder-master", type=Path, action="append", default=[],
                        help="Finished 86Box builder directory whose OS matches an exhibit (repeatable)")
    args = parser.parse_args()
    if args.dos_tools_only:
        index = args.media / "index.json"
        collection = json.loads(index.read_text())
        collection.setdefault("workbench", {})["dosLibraryCDs"] = prepare_dos_tools(
            args.media, args.cache, collection.get("library", [])
        )
        atomic_write(index, lambda handle: handle.write(json.dumps(collection, indent=2).encode()))
        return
    index = args.media / "index.json"
    if args.update_index:
        if not args.manifest or not index.is_file():
            parser.error("--update-index requires an existing index and at least one manifest")
        collection = json.loads(index.read_text())
    else:
        collection = defaults(args.media, args.runtime, args.cache)
    for master in args.builder_master:
        build = json.loads((master / "build.json").read_text())
        exhibit = build["os"]
        if exhibit not in CATALOG:
            parser.error(f"No exhibit matches the 86Box build OS {exhibit!r}")
        title = CATALOG[exhibit]["name"]
        collection.setdefault(exhibit, []).insert(0, add_media(args.media, master / "disk.img",
                                                               f"Installed {title} · {build['preset']}", "hda"))
    for manifest in args.manifest:
        config = json.loads(manifest.read_text())
        for exhibit, entries in config.items():
            if exhibit == "libraryTitles":
                for title in entries:
                    if (not isinstance(title, dict)
                        or not all(isinstance(title.get(field), str) and title[field].strip()
                                   for field in ("source", "name", "kind", "note"))
                        or not isinstance(title.get("families"), list) or not title["families"]
                        or not all(isinstance(name, str) and name for name in title["families"])
                        or not isinstance(title.get("years"), list) or len(title["years"]) != 2
                        or not all(isinstance(year, int) for year in title["years"])
                        or title["years"][0] > title["years"][1]):
                        parser.error("Library titles require source, name, kind, note, families and a year range")
                titles = collection.setdefault("libraryTitles", [])
                for title in entries:
                    if title not in titles:
                        titles.append(title)
                continue
            if exhibit not in CATALOG and exhibit != "library":
                parser.error(f"Unknown exhibit: {exhibit}")
            staged = collection.setdefault(exhibit, [])
            for entry in entries:
                item = external_entry(args.media, exhibit, entry, manifest.parent, args.cache)
                if "default" in entry and (type(entry["default"]) is not bool or item["drive"] != "hda"):
                    parser.error("default requires a hard disk entry and a Boolean value")
                if entry.get("default") or "growFatMiB" in entry:
                    staged[:] = [item, *(disk for disk in staged if disk["sha256"] != item["sha256"])]
                elif item not in staged:
                    staged.append(item)
    if args.workbench or args.library_dir:
        collection["workbench"] = prepare_workbench(args.media, args.cache, args.library_dir)
    if args.dos_tools:
        collection.setdefault("workbench", {})["dosLibraryCDs"] = prepare_dos_tools(
            args.media, args.cache, collection.get("library", [])
        )
    atomic_write(args.media / "index.json", lambda handle: handle.write(json.dumps(collection, indent=2).encode()))
    print(f"Prepared {sum(len(entries) for key, entries in collection.items() if isinstance(entries, list) and key != "libraryTitles")} media objects in {args.media}")


if __name__ == "__main__":
    main()
