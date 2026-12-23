#!/usr/bin/env python3
"""Reassemble a split v86 demo hard disk into a local raw image."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import fcntl
import gzip
import hashlib
from http.client import HTTPSConnection, HTTPException
from pathlib import Path
import os
import threading
import time


CHUNK_SIZE = 256 * 1024
IMAGES = {
    "winnt-31": ("winnt31", 87 * 1024 * 1024, "c2ffd9417b95e9cbb1de866ee2bcb6844519aad34acf37f634b1d67c6f0a77a6"),
    "winnt-40": ("winnt4_noacpi", 523837440, "fcc3dcd6534fcc4e98967d78d8ccb5b746244a2a1031ee8b9e14948fc1953d5a"),
    "win98se": ("windows98", 300 * 1024 * 1024, "a3325b93873934873a8f39501b9087b6d8e8d73eee8d97b69f1a41eeddea4f91"),
    "winme": ("windowsme-v3", 1024 * 1024 * 1024, "cad244a578d5bcd9b9fa4ec0b7e53a42c8f57dfdbb0db4476aa7dbd6e5775d5f"),
    "win2000": ("windows2k-v2", 2 * 1024 * 1024 * 1024, "7db44652fbcda11d4d39013ee08aa7e66d15a3c1839880bc1ebc59bf86844de0"),
    "386bsd-10": ("386bsd", 536870912, "d4306273ee60a38feedcc14bc1533e4a8922170b3b5debec529d39ef8d378161", 1024 * 1024),
    "netbsd-401": ("netbsd", 511000064, "1864506ebba977423a166d18ca7dbdcb49f01033220bfec566b5d4ce51936abd", 1024 * 1024),
}


def download(exhibit, output, digest):
    folder, size, pinned_sha256, *chunk_sizes = IMAGES[exhibit]
    chunk_size = chunk_sizes[0] if chunk_sizes else CHUNK_SIZE
    offsets = range(0, size, chunk_size)
    partial = output.with_suffix(".partial.img")
    received = output.with_suffix(".received")
    thread = threading.local()
    scratch = output.parent
    scratch.mkdir(parents=True, exist_ok=True)
    if output.exists():
        raise FileExistsError(output)
    if partial.exists() != received.exists():
        raise ValueError("The partial image and its resume map must be kept together.")

    def fetch(offset):
        end = offset + chunk_size
        path = f"/{folder}/{offset}-{end}.img"
        for attempt in range(4):
            if not getattr(thread, "connection", None):
                thread.connection = HTTPSConnection("i.copy.sh", timeout=20)
            try:
                thread.connection.request("GET", path, headers={"Accept-Encoding": "gzip"})
                response = thread.connection.getresponse()
                data = response.read()
                if response.status != 200:
                    raise OSError(f"{path} returned HTTP {response.status}")
                if response.getheader("Content-Encoding") == "gzip":
                    data = gzip.decompress(data)
                expected = min(CHUNK_SIZE, size - offset)
                if len(data) not in {expected, chunk_size}:
                    raise OSError(f"Unexpected chunk size for {path}")
                return data[:expected]
            except (OSError, HTTPException):
                thread.connection.close()
                thread.connection = None
                if attempt == 3:
                    raise
                time.sleep(1 + attempt)

    mode = "r+b" if partial.exists() else "x+b"
    with partial.open(mode) as disk, received.open(mode) as progress:
        if mode == "x+b":
            disk.truncate(size)
            progress.truncate(len(offsets))
        if disk.seek(0, os.SEEK_END) != size or progress.seek(0, os.SEEK_END) != len(offsets):
            raise ValueError("The partial image or resume map has the wrong size.")
        progress.seek(0)
        pending = [offset for offset, byte in zip(offsets, progress.read()) if byte == 0]
        with ThreadPoolExecutor(max_workers=8) as workers:
            def save_chunk(offset):
                data = fetch(offset)
                if os.pwrite(disk.fileno(), data, offset) != len(data):
                    raise OSError(f"Short write at disk offset {offset}")
                os.pwrite(progress.fileno(), b"\x01", offset // chunk_size)

            for count, _ in enumerate(workers.map(save_chunk, pending), 1):
                if count % 256 == 0 or count == len(pending):
                    print(f"{exhibit}: {count}/{len(pending)} remaining chunks retrieved", flush=True)
        disk.seek(0)
        sha256 = hashlib.file_digest(disk, "sha256").hexdigest()
    if sha256 != (digest or pinned_sha256).lower():
        raise ValueError(f"SHA-256 mismatch for {output.name}: {sha256}")
    os.link(partial, output)
    partial.unlink()
    received.unlink()
    print(f"{sha256}  {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exhibit", choices=IMAGES)
    parser.add_argument("output", type=Path)
    parser.add_argument("--sha256", help="Override the recorded source SHA-256")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.with_suffix(".lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            parser.error(f"An import is already writing {args.output}")
        download(args.exhibit, args.output, args.sha256)


if __name__ == "__main__":
    main()
