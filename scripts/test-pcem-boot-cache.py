#!/usr/bin/env python3
"""Check the later read list added to a PCem startup cache."""

import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("boot_cache", Path(__file__).with_name("pcem-boot-cache.py"))
boot_cache = importlib.util.module_from_spec(spec)
spec.loader.exec_module(boot_cache)

BLOCK = boot_cache.BLOCK_SIZE
IMAGE = "a" * 64 + ".img"


class LaterReads(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        (self.root / "objects").mkdir()
        self.write("objects/boot.pcem-boot.json", {
            "image": IMAGE, "asset": "boot.gz", "size": 8 * BLOCK + 512,
            "bytes": 2 * BLOCK, "ranges": [[0, 2 * BLOCK, 0]],
        })
        self.write("index.json", {"winme": [{
            "drive": "hda", "url": f"/media/objects/{IMAGE}",
            "pcemBootCache": "/media/objects/boot.pcem-boot.json",
        }]})

    def write(self, name, contents):
        (self.root / name).write_text(json.dumps(contents))

    def add(self, reads, image=IMAGE):
        self.write("trace.json", {"id": "winme", "boot": "pass", "profile": {"diskReadTrace": {image: reads}}})
        boot_cache.add_later_reads(
            self.root, self.root / "index.json", self.root / "trace.json", self.root / "next.json")
        master = json.loads((self.root / "next.json").read_text())["winme"][0]
        return json.loads((self.root / "objects" / Path(master["pcemBootCache"]).name).read_text())

    def test_lists_uncached_blocks_once_in_read_order(self):
        descriptor = self.add([[8 * BLOCK, 512], [BLOCK, 3 * BLOCK], [3 * BLOCK, BLOCK]])
        self.assertEqual(descriptor["later"], [8 * BLOCK, 2 * BLOCK, 3 * BLOCK])
        self.assertEqual(descriptor["ranges"], [[0, 2 * BLOCK, 0]])

    def test_ignores_reads_from_other_disks(self):
        self.assertEqual(self.add([[4 * BLOCK, BLOCK]], "b" * 64 + ".img")["later"], [])


if __name__ == "__main__":
    unittest.main()
