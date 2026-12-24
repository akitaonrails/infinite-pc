#!/usr/bin/env python3
"""Pack the original Windows JDK 1.0.2 compiler, libraries, and headers."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path, PurePosixPath
from urllib.parse import quote
from urllib.request import Request, urlopen
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from media import atomic_write

REPOSITORY = "YujiSoftware/JDK1.0"
REVISION = "58688a094594200309a2f7cecf67a788eff3a037"


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "InfinitePC/0.1"}), timeout=45) as response:
        return response.read()


def sdk_entry(entry):
    path = PurePosixPath(entry["path"])
    return (entry["type"] == "blob" and entry["mode"] == "100644"
            and (path.parts[0] in {"bin", "include", "lib"} or str(path) in {"COPYRIGHT", "README"})
            and not path.is_absolute() and ".." not in path.parts)


def read_blob(entry):
    name = entry["path"]
    data = fetch(f"https://raw.githubusercontent.com/{REPOSITORY}/{REVISION}/{quote(name)}")
    if hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != entry["sha"]:
        raise ValueError(f"{name}: Git blob mismatch")
    return name, data


def prepare(output):
    tree = json.loads(fetch(f"https://api.github.com/repos/{REPOSITORY}/git/trees/{REVISION}?recursive=1"))
    entries = sorted((entry for entry in tree["tree"] if sdk_entry(entry)), key=lambda entry: entry["path"])
    if not {"bin/javac.exe", "bin/java.exe", "lib/classes.zip", "COPYRIGHT"}.issubset(entry["path"] for entry in entries):
        raise ValueError("The release tree is missing required SDK files")

    def write(handle):
        with ThreadPoolExecutor(max_workers=6) as jobs, ZipFile(handle, "w") as archive:
            for name, data in jobs.map(read_blob, entries):
                file = ZipInfo(name, date_time=(2000, 1, 1, 0, 0, 0))
                archive.writestr(file, data, compress_type=ZIP_DEFLATED)

    atomic_write(output, write)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    prepare(parser.parse_args().output)
