#!/usr/bin/env python3

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pcem


class MouseLauncherTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.runtime = Path(temporary.name)
        for folder in ("js", "pcem"):
            (self.runtime / folder).mkdir()
        (self.runtime / "index-cache-v4.html").write_text('{"./js/emulator.js":"./js/emulator-cache-v4.js"}')
        (self.runtime / "js/emulator-cache-v4.js").write_text("locateFile: (f) => 'pcem/' + f + '?' + BUILD_TAG,")
        self.core = b"\x0b" * (pcem.MOUSE_REPLY_OFFSET + 2)
        (self.runtime / "pcem/pcem.wasm").write_bytes(self.core)

    def test_launcher_loads_a_core_that_differs_by_one_byte(self):
        expected = bytearray(self.core)
        expected[pcem.MOUSE_REPLY_OFFSET] = 0
        with patch.multiple(pcem, CORE_SHA256=sha256(self.core).hexdigest(),
                            MOUSE_CORE_SHA256=sha256(expected).hexdigest()):
            pcem.prepare_mouse_launcher(self.runtime)
        self.assertEqual((self.runtime / "pcem/pcem-mouse-v1.wasm").read_bytes(), expected)
        self.assertEqual((self.runtime / "pcem/pcem.wasm").read_bytes(), self.core)
        self.assertIn("pcem-mouse-v1.wasm", (self.runtime / "js/emulator-mouse-v2.js").read_text())
        self.assertIn("./js/emulator-mouse-v2.js", (self.runtime / "index-mouse-v2.html").read_text())

    def test_unknown_core_is_left_alone(self):
        with self.assertRaisesRegex(ValueError, "core changed"):
            pcem.prepare_mouse_launcher(self.runtime)
        self.assertFalse((self.runtime / "index-mouse-v2.html").exists())


class GuestEjectTests(unittest.TestCase):
    def test_numbers_use_the_webassembly_encoding(self):
        for value, encoded in ((7, b"\x07"), (6328, b"\xb8\x31"), (pcem.IMAGE_PATH_ADDRESS, b"\xd0\xd4\x88\x03")):
            self.assertEqual(pcem.leb128(value), encoded)
            self.assertEqual(pcem.read_leb128(encoded, 0), (value, len(encoded)))

    def test_an_entry_goes_to_the_end_of_its_section(self):
        header = b"\0asm\x01\0\0\0"
        core = header + b"\x01\x02\x01\xaa" + b"\x03\x02\x01\x05" + b"\x0a\x01\x00"
        self.assertEqual(pcem.append_to_section(core, 3, b"\x07"),
                         header + b"\x01\x02\x01\xaa" + b"\x03\x03\x02\x05\x07" + b"\x0a\x01\x00")


if __name__ == "__main__":
    unittest.main()
